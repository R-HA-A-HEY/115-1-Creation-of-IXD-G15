const SUPABASE_URL = 'https://vhehfoulccctdbotnqvs.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_ZN-9HnLd__3S-ATQt0lwEQ_ejia2SUd';

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export async function saveScore(playerName, finalScore) {
    const { data, error } = await db
        .from('leaderboard')
        .insert([
            { player_name: playerName, score: finalScore } // 欄位名稱必須與資料表完全一致
        ]);

    if (error) {
        console.error(error.message);
    } else {
        console.log(data);
    }
}

export async function loadLeaderboard(limit) {
    const { data, error } = await db
        .from('leaderboard')
        .select('player_name, score')       // 選取要讀取的欄位
        .order('score', { ascending: false }) // 依照分數由高到低排序（false 代表遞減）
        .limit(limit);                            // 只拿前 5 名

    if (error) {
        console.error(error.message);
    } else {
        console.log(data);
        return data;
    }
}

const code = document.querySelector('.discount-code'), count = document.getElementById('discountCount');
let busy = false, lastCopy = 0, writing = false;
async function readCount() { try { const { data, error } = await db.rpc('sujie_discount_count'); if (error) throw error; count.textContent = data; } catch (error) { console.error(error); count.textContent = '—'; } }
async function increment() { if (busy || Date.now() - lastCopy < 700) return; busy = true; lastCopy = Date.now(); try { const { data, error } = await db.rpc('sujie_discount_copy'); if (error) throw error; count.textContent = data; } catch (error) { console.error(error); alert('代碼已複製，但統計失敗。請確認 Supabase 已執行 discount_counter.sql。'); } finally { busy = false; } }
document.addEventListener('copy', e => { const selection = window.getSelection(); if (!document.getElementById('discount').classList.contains('active') || !selection || selection.toString().trim() !== 'SUJIE' || !code.contains(selection.anchorNode)) return; if (e.clipboardData) { e.clipboardData.setData('text/plain', 'SUJIE'); e.preventDefault(); } if (!writing) increment(); }, true);
async function copyCode() { if (writing) return; writing = true; try { await navigator.clipboard.writeText('SUJIE'); await increment(); } catch (e) { alert('請長按選取 SUJIE 後複製'); } finally { writing = false; } }
let pressedAt = 0; code.addEventListener('pointerdown', () => { pressedAt = Date.now(); });
code.addEventListener('click', () => { if (Date.now() - pressedAt > 450 || window.getSelection()?.toString()) return; copyCode(); }); code.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); copyCode(); } });
document.getElementById('discountBtn').addEventListener('click', readCount);
const rank = document.getElementById('ranking'), box = document.getElementById('rankBox'); let generation = 0;
async function allRanks() { const g = ++generation; let rows = []; for (let offset = 0; ; offset += 500) { const { data, error } = await db.from('leaderboard').select('player_name,score').order('score', { ascending: false }).order('player_name', { ascending: true }).range(offset, offset + 499); if (error) return; rows.push(...data); if (data.length < 500) break; } if (g !== generation || !rank.classList.contains('active') || !rows.length) return; const frag = document.createDocumentFragment(); rows.forEach((r, i) => { const row = document.createElement('div'), name = document.createElement('span'), score = document.createElement('b'); row.className = 'rank-item'; name.textContent = `${i + 1}. ${r.player_name}`; score.textContent = `${Math.floor(r.score)}分`; row.append(name, score); frag.append(row); }); box.replaceChildren(frag); }
// Wait for the existing five-row renderer to finish before replacing its output.
let lastActive = false; new MutationObserver(() => { const active = rank.classList.contains('active'); if (active && !lastActive) { const observer = new MutationObserver(() => { if (box.children.length) { observer.disconnect(); allRanks(); } }); observer.observe(box, { childList: true }); setTimeout(() => { observer.disconnect(); allRanks(); }, 1800); } lastActive = active; }).observe(rank, { attributes: true, attributeFilter: ['class'] });
//   async function testDatabase() {
//     await saveScore('測試玩家', 100);
//     await loadLeaderboard();
//   }

//   testDatabase();