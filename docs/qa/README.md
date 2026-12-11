# QA(ステージ1)

他の AI(Playwright が使えるもの)に、ステージ1の進行不能バグ・不具合・QA を調べてもらうための資料。

| ファイル | 中身 |
|---|---|
| [QA_AI_PROMPT.md](QA_AI_PROMPT.md) | **AI に貼る依頼文**。環境の作り方、操作方法、内部状態の見方、守るルール、報告の形式 |
| [QA_CHECKLIST_stage1.md](QA_CHECKLIST_stage1.md) | QA チェックシート。AI が埋める(○ / × / − と証拠) |
| [stage1-status.md](stage1-status.md) | ステージ1の完成状況(できていること・残り) |
| `reports/` | AI の報告の置き場。`YYYYMMDD_<AI名>.md` で保存してもらう |

関連: [acceptance-criteria.md](../acceptance-criteria.md)(合格基準の原本)、[stage1-checklist.md](../stage1-checklist.md)(手遊びの確認表。人が埋める)、[GDD.md](../GDD.md)(仕様)。

使い方: ① `npm run dev` で起動できることを確かめる ② QA_AI_PROMPT.md の「依頼文」を AI に貼る ③ 返ってきた報告を `reports/` に置く ④ 報告をこのプロジェクトの AI(私)に渡すと、直す。
