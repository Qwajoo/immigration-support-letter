# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
- 2026-12-29 · 首页外链锚文本强制品牌词（brand）与长尾变体（keyword_variant），禁止追加 exact 匹配锚文本（2026-12-29，首asel页13条外链100% exact 后的纠偏） — owner's words: "后续所有首页外链强制切向品牌词（brand）与长尾变体词（keyword_variant），停止继续追加 exact 锚文本。" (from dijiang:turn_41bb9c5675b142ec9a9e)
- 2026-12-26 · 支付通道只使用 Waffo（pancake.waffo.ai），全站与代码严禁 Stripe；维持 $9.9 单份和 $19.9 五份打包的一次性买断，不做订阅；默认 28 U.S.C. § 1746，Notary Jurat 可选，避开 I-864/H-1B/EB-1A。 — owner's words: "本站支付通道确定使用 Waffo（pancake.waffo.ai），严禁使用 Stripe Checkout。后续 PRD、结账接口、订单表、定价页以及全部法律页（/privacy/、/terms/、/refund/、/cookies/）均须统一写 Waffo，不要出现任何 Stripe 字样。维持既定一次性买断定价不变：单份无水印 PDF + 可编辑 DOCX $9.9；全套 5 份家庭/证人信件打包 $19.9；严禁改成订阅制。" — why: 站长明确更正并要求直接并入当前调研和 PRD，不重启规划。 (from dijiang:turn_0a5bf878280042d7b1a8)

## Never do
- 2026-12-29 · Never request the freeFirstLaunch=false project-settings consent card again on this site; the owner explicitly declined it and asked for another approach. — why: Use site source/checkout wiring and post-release live-setup instead of the project-field consent card. (from dijiang:turn_28d29f62edb34479a390)

## Product decisions
- 2026-12-29 · While freeFirstLaunch is set in lib/site-config.json, keep public pages free of Sign in (data-shipsite-google-login), /sign-in/, /account/ and data-shipsite-checkout controls and keep /pricing/ paid buttons as non-intera — why: Platform free-first rule explicitly overrides owner B1's request to turn on public sign-in/checkout in a repair, and QA/build-check enforce zero free-first residue; coordinator also reported /payments/live-setup returning free_first. (from run_0b4aa5d4-66a)

## Open issues
- 2026-12-31 · QA keeps finding: commerce:site-payment-redirect: the site's checkout session (GET /api/pay/checkout) did not reach Waffo's hosted checkout (at /api/pay/checkout, HTTP 502): {"error":"checkout_failed"} — fix the site's o — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_75511b44-04d-infra-qa)
- 2026-12-31 · Live payments activation is blocked only by production missing PAYMENT_MERCHANT_ID and PAYMENT_PRIVATE_KEY secrets plus platform run_command quota (cf_included_quota) that resets at the top of the hour. — why: Live /api/pay/status on immigrationsupportletter.com already runs lib/waffo-routes.mjs for project prj_e3615f2b-8e7 (store STO_0tYIWAKvxoQKMGlaeQ2uZR, mode live, keysBound false) and withResolvedProducts auto-discovers active live products when keys are bound; (from run_37fd44cc-a44)
- 2026-12-30 · trial_task production settlement cannot be hooked into a real route on this site because letter preview and PDF/DOCX export are 100% client-side (LetterBuilderTool.tsx hardcodes unlocked=false, no server export/entitleme — why: Spec forbids inferring access/outcome from payment, price, lane or plan and requires reporting the gap rather than inventing rows; backend/trial-task.mjs (server-only, evs_+16 hex SHA-256 id, INSERT OR IGNORE) and worker.mjs browser rejection are ready for a f (from run_72e22731-b7e)
- 2026-12-30 · QA keeps finding: semantic:backend:visitor-link:/api/pay/checkout?plan=single:the link "Buy the single letter — $9.90" to /api/pay/checkout?plan=single on /pricing/ answers HTTP 503 application/json {"error":"api_key_mis — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_1abe8139-770-infra-qa)

## Lessons
- 2026-12-29 · app/frame.css and components/ShipsitePlanAction.tsx are read-only platform kit files (edits refused); header button contrast must be fixed in components/AccountArea.tsx look styles (look.signIn is shared by retry-config, — why: Re-discovered across turns 1-4 while fixing B4-B21 contrast and investigating B3 Waffo checkout; avoiding these traps saves turns for B1-B3 checkout readiness gating and Waffo bindings still open. (from run_159f9a61-277)
- 2026-12-26 · 布局套件中双栏工具必须把 data-split 放在 .ss-tool-body 上，字段必须用 div.ss-field 包裹并列的 label.ss-field-label 和控件。 — why: 首页实测把 data-split 放在 .ss-tool 上导致左右分栏失效；用 label.ss-field 包住 textarea 会把字段排成挤压横向行，把移动端主按钮推出首屏。 (from run_c82b6c2e-747-design)
