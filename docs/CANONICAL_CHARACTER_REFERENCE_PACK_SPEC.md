# LUNA + LEO — Canonical Character Reference Pack Specification

Date: 2026-12-01  
Status: proposed specification; `LEO-CAND-ARCH-003` is the user's preferred baseline over candidates 001 and 002, but it still requires naturalization. It is not yet a final naturalistic face reference. Full reference pack and production/video authorization remain blocked.

## 1. Purpose and approval boundary

This specification defines how to build, compare, approve, version, and use the canonical visual identity packs for LUNA and LEO. Its purpose is to reduce face drift, body inconsistency, neck/face mismatch, hand defects, and the "different actor every shot" effect.

**No image becomes canonical through recency, assistant preference, filename, visual similarity, or inclusion in a contact sheet.** Approval must be an explicit user decision tied to an exact candidate ID and revision. Until then, all existing candidates remain historical or experimental and must not be supplied as authoritative image-to-video references.

This document authorizes preparation and controlled review only. It does not authorize paid generation, production video, provider selection, or automatic retries.

## 2. Identity constraints already established

### LUNA
- Adult woman, approximately 27 in presentation.
- Elegant, attractive, luxury-European styling.
- Long, glossy chestnut/dark-brown hair is the established direction.
- Beauty must remain natural rather than exaggerated or heavily retouched.
- Dark hair with light eyes was requested as an experiment, not approved as final eye color.

### LEO
- Adult man, handsome and attractive, with natural proportions and a refined luxury-European presentation.
- Masculine wardrobe and styling; never place him in women's clothing.
- Face, hair, eye color, exact age presentation, and body details remain unapproved until tied to a candidate and explicit approval.

### Couple continuity
- Both characters must remain independently recognizable in the same frame.
- No blending, swapping, or borrowing facial features, hair, body shape, or clothing between them.
- Romantic chemistry should come from expression, gaze, timing, and natural gestures—not distorted anatomy or exaggerated poses.

## 3. Candidate generation and comparison rules

1. Assign every candidate a unique immutable ID before review (for example, `LUNA-CAND-001` or `LEO-CAND-001`).
2. Generate candidates as separate single-character images. Do not begin with a couple collage or multi-panel contact sheet as the identity source.
3. Keep prompts, model/version, settings, date, and source image lineage with each candidate.
4. Change one major visual variable at a time. Do not simultaneously change face shape, hair, eye color, age presentation, wardrobe, and lighting.
5. Present a small, clearly labeled comparison set; do not silently replace a prior candidate.
6. Mark rejected candidates `REJECTED` and retain their IDs so they cannot re-enter production accidentally.
7. Do not describe an assistant-selected candidate as "the user's choice".

## 4. Required reference pack per character

The minimum pack is built from one approved identity, not independently generated unrelated views.

| ID suffix | Required image | Purpose |
|---|---|---|
| `-P01` | Neutral front head-and-shoulders portrait | Primary face identity anchor |
| `-P02` | Three-quarter portrait, turned about 30–45 degrees | Nose, cheek, jaw, and eye geometry |
| `-P03` | Side profile | Profile and face-to-neck continuity |
| `-B01` | Full-body front, relaxed neutral stance | Body proportions and posture |
| `-B02` | Full-body three-quarter stance | Depth, shoulder/hip proportions, silhouette |
| `-E01` | Subtle natural smile | Expression range without identity change |
| `-E02` | Neutral attentive expression | Baseline performance reference |

Optional after the minimum pack passes:
- A second natural expression (mild surprise or amusement).
- A controlled wardrobe variant.
- A couple reference frame made only from the two approved individual packs.

Do not use hand-on-cheek, hand-near-face, extreme perspective, dramatic profile shadows, sunglasses, hats, heavy filters, beauty retouching, or busy backgrounds in the core identity pack. Hands should be visible only where their anatomy can be inspected clearly.

## 5. Capture and rendering standards

Use consistent conditions across views:
- Photorealistic live-action appearance; visible natural skin texture and fine hair detail.
- Soft, neutral, even lighting with realistic shadows; no colored cinematic lighting in the core pack.
- Plain, uncluttered neutral background.
- Eye-level camera; natural lens perspective; avoid wide-angle facial distortion.
- Consistent distance, framing, exposure, and color balance.
- No text, watermark, collage layout, beauty filter, artificial skin smoothing, or excessive sharpening.
- Neutral, fitted but non-revealing clothing for body references; realistic anatomy and non-exaggerated proportions.
- Natural head/neck proportions and a clearly continuous jaw-to-neck transition.
- No props or accessories that obscure identity features.

Core face views should use the same hair styling and wardrobe. Any intentional hair or wardrobe variation is recorded as a separate optional variant, never as a replacement identity.

## 6. Identity anchors and allowed variation

For each approved character, record a concise identity sheet covering:
- Face silhouette and jaw/chin shape.
- Eye shape and approved eye color.
- Brow shape and spacing.
- Nose bridge/tip and width.
- Mouth/lip shape and smile characteristics.
- Hair color, hairline, length, texture, and parting.
- Skin tone and natural texture.
- Ear shape/visibility and distinguishing marks, if any.
- Adult age presentation.
- Height impression, shoulder/hip proportions, and build from full-body references.
- Voice identity only after a separate audio approval.

Classify attributes as:
- **LOCKED:** must remain stable across all scenes.
- **FLEXIBLE:** may vary within the approved range (expression, gaze, natural pose).
- **SCENE-DEPENDENT:** wardrobe, accessories, hairstyle arrangement, lighting, and environment may change only when the script calls for it.

Never infer an unapproved trait from a candidate image. If two approved views conflict, stop and resolve the reference pack before video testing.

## 7. Quality gates

### Image-pack gate
Every required view must pass:
- Same apparent person across all angles.
- No face geometry or eye-color drift.
- Plausible ears, teeth, hairline, neck, shoulders, hands, and body proportions where visible.
- Natural skin and hair detail without wax/plastic rendering.
- No hidden anatomy defects caused by cropping or occlusion.
- Consistent lighting and camera perspective.

### Video gate
After user approval of both packs, use the five controlled shots in `CHARACTER_REALISM_QA_PROTOCOL.md`. Begin with one portrait-stability shot and one two-person interaction shot. Continue to dialogue, full-body motion, and camera/lighting tests only if the first two pass.

A single hard failure—identity drift, face/neck mismatch, malformed hands/limbs, face blending, strong flicker/warping, or unnatural body movement—rejects that test regardless of average score.

## 8. Versioning, evidence, and registry

Use immutable pack versions such as `LUNA-REF-v1.0` and `LEO-REF-v1.0`. A new face, eye color, hairline, body proportions, or other locked attribute requires a new major version and renewed user approval. Minor revisions may correct metadata or replace a technically defective view only if the identity itself does not change; document the reason and preserve the previous version.

For every image, store:
- Candidate/asset ID and exact filename or Library file ID.
- Character and pack version.
- File SHA-256 digest when the bytes are available.
- Created date, model/version, prompt version, settings, and source lineage.
- Status: `EXPERIMENTAL`, `APPROVED`, `REJECTED`, or `SUPERSEDED`.
- Exact approval evidence (user statement, date, and exact candidate ID).
- Known defects and permitted use.

The asset registry remains the source of truth. A candidate cannot be marked `APPROVED` without exact approval evidence. Never overwrite a previous approved file; create a new version and retain history.

## 9. Privacy, cost, and operational safeguards

- Do not expose access tokens, private account data, or credentials in prompts, filenames, metadata, or repository files.
- Do not upload user-private reference files to public repositories.
- Prefer local/low-cost candidate preparation where feasible; verify current route pricing before any paid request.
- Before every paid generation, record model, route, duration, resolution, estimated cost, and a hard budget ceiling.
- Default to one attempt. A retry requires a documented change; stop after two retries or at the budget ceiling, whichever comes first.
- No automatic paid provider failover.
- Preserve the original approved reference files and their hashes; do not recompress or edit the only canonical copy.

## 10. Approval record template

Complete one record for each character:

- Character:
- Candidate ID(s) reviewed:
- Selected exact candidate ID and file:
- Pack version:
- Locked identity attributes:
- Flexible attributes:
- Rejected candidate IDs:
- User approval statement and date:
- Approval status:
- Known limitations:
- SHA-256 digest(s), if available:

Until the approval record is complete for both LUNA and LEO, the production gate remains **BLOCKED**. The next permissible step is to prepare a small labeled candidate set for user review—not to start production video generation.


## 11. Private candidate inventory — 2026-11-30 review

This inventory records assets found in the private ChatGPT Library. It is provenance documentation only. No private image bytes are copied into this public repository.

### LUNA-CAND-20261130-001 — Professional Studio Portrait.png

- Library file ID: `file_00000000186481f59fbca0b5dd353795`
- Created in Library: 2026-11-30 06:00:42 UTC
- File: PNG, 1199 × 1312, 2,531,047 bytes
- SHA-256: `b668360e24f3ff06ebd27399a38f2d066363a50365d51a43bbd950f92aad01bd`
- Visual inspection: single adult woman, neutral front-facing head-and-shoulders studio portrait; long dark chestnut-brown hair, light-looking eyes, black jacket, plain grey background. Face is unobstructed and the jaw-to-neck transition is visible.
- Limitations observed: only one frontal crop; no three-quarter, profile, or full-body evidence. Skin rendering appears polished/smoothed relative to the natural live-action target. No LEO counterpart is attached to this candidate.
- Prompt, model/version, settings, seed, and source lineage: **UNVERIFIED / not present in the recovered Library metadata**.
- User approval evidence tied to this exact ID: **NONE FOUND**.
- Status: **EXPERIMENTAL — NOT APPROVED; DO NOT USE FOR IMAGE-TO-VIDEO OR PRODUCTION**.
- Permitted use: one-image visual review only. Do not silently infer that this is the previously requested dark-hair/light-eyes experiment merely because the visible traits are similar.

### Existing couple-image archive entries (comparison only)

| Asset | Library file ID | Status | Use restriction |
|---|---|---|---|
| `Elegant Couple Portrait in a Luxe Interior.png` (2026-11-28) | `file_000000009e948210be68fc6fbfaa986a` | EXPERIMENTAL / UNVERIFIED | Couple-style comparison only; not a source for either individual identity pack |
| `Glamorous Couple in Warm Luxury.png` (2026-11-19) | `file_000000009ee48210935885a5db4b110d` | EXPERIMENTAL / UNVERIFIED | Earlier dark-hair/light-eye comparison only; prompt-to-file mapping and approval remain unverified |
| `Luxury Couple Portrait.png` (2026-11-19) | `file_000000002e888210a5d94d9a62de950b` | EXPERIMENTAL / UNVERIFIED | Historical couple comparison only |

### Review conclusion

The new single-woman studio portrait is the only newly surfaced standalone face candidate in this review. It is a useful starting point for a visual decision, but it is not a complete reference pack and has no exact-ID approval. Keep the LUNA and LEO production gates blocked. The next review must be a decision on this exact candidate (accept for further controlled reference-pack work or reject), not an automatic promotion and not a request for six new images.


## 12. Follow-up visual continuity review — 2026-11-30

The user reviewed the revised studio portrait and said it was "خوبه بد نیست" (good, not bad), then explicitly instructed: **keep LUNA's face stable**. This is positive feedback, but it is not an exact-ID canonical approval. Keep the production gate blocked.

### Candidate lineage

| Candidate ID | Asset / generation | Visual role | Status |
|---|---|---|---|
| `LUNA-CAND-20261130-001` | Original studio portrait; Library file ID `file_00000000186481f59fbca0b5dd353795` | Base face candidate | EXPERIMENTAL |
| `LUNA-CAND-20261130-002` | Slightly younger studio portrait; generation ID `c89c688f-2cbd-4155-8282-29a167489bec`; Library file ID `file_00000000195881f58bc26a98aada8572`; SHA-256 `4cd20bb6ba5d0ffc0ef51348ef11a3ec38cbf697faec079a46000b0a23ac134d`; PNG 1086 × 1448 | Revised age presentation; preserves dark-brown hair and light hazel/grey-green eyes | EXPERIMENTAL — user feedback positive but not approved |
| `LUNA-CAND-20261130-003` | Luxury-interior portrait; generation ID `4338d2dc-7822-4a00-94c9-eb77512a7685`; Library file ID `file_000000005a9881f585d1597f1b3873e7`; SHA-256 `f47af4ae1bb53288b249a5a50c445c2057f0f962f5d587003b84f32e3abacbc2`; PNG 1199 × 1312 | Scene/style variation using the same intended LUNA identity | EXPERIMENTAL — user has not explicitly approved this exact image |

### Identity continuity lock — provisional, mandatory for all further tests

Until the user explicitly approves an exact candidate ID, the following are provisional visual anchors, not a final canon:
- Same facial identity and geometry as the reviewed studio candidate; do not redesign, beautify into a different person, or substitute another face.
- Adult presentation approximately 25–27.
- Long, naturally voluminous dark chestnut-brown hair.
- Light hazel / grey-green eyes, pending final eye-color approval.
- Preserve brow shape, eye spacing, nose, lips, jawline, chin, and face proportions across every variation.
- Scene changes may alter lighting, wardrobe, pose, expression, and background only. They must not alter identity.
- Do not use independent text-to-image generations as new identity anchors. Derive future views as controlled variations from the exact selected source image, one variable at a time.
- Compare generated views against the source before use. Any noticeable face drift, eye-color shift, hair-color shift, age shift, face/neck mismatch, or anatomy defect fails the test.
- Never use a different candidate merely because it looks more attractive in one scene.

### Next controlled step

Prepare one three-quarter view from the same selected studio candidate, preserving the exact face identity and changing only head angle. Review side-by-side against the source before creating a profile or full-body reference. No video generation, provider selection, paid retry, or production use is authorized by this review.


### Controlled-angle attempt — lineage check failed

- Test ID: `LUNA-ANGLE-TEST-20261130-001`
- Generation ID: `e1acd800-a79f-40ad-8649-45fc641a4f0c`
- Library file ID: `file_00000000c2c881f591e2d1d42d543a6a`
- SHA-256: `094edba9d24699a6c77f0f824f5ae25d844da5e3a019085949196548f4226864`
- PNG: 1199 × 1312
- The result is visually similar in broad traits, but generation metadata reports no parent image lineage. Therefore it cannot prove that it preserves the exact source identity.
- Status: **NOT ACCEPTED INTO THE REFERENCE PACK**. Do not use as an alternate angle or image-to-video reference. Retain only as a rejected process test.
- Process correction: no further independently prompted portraits should be represented as the same LUNA face. A future angle reference must be produced by an image-edit operation demonstrably linked to the exact selected source, then pass direct visual comparison. If that lineage cannot be established, stop rather than introduce face drift.


### Scene-variation continuity attempt — not an identity proof

- Test ID: `LUNA-SCENE-TEST-20261130-001`
- Generation ID: `3786ce55-587c-485d-8400-fbd3c6b93d32`
- Library file ID: `file_00000000fd7c81f5b01c0f57c128e7d0`
- SHA-256: `a8cb4a311c9ef90ce54ff5dfca6b20ab08d4e640bd327bd1a41350e20db915e5`
- PNG: 1312 × 1199
- Result: similar overall visual direction in a luxury interior, but generation metadata again reports `parent_gen_id: null` and `edit_op: null`. It is a fresh generation, not a verifiable edit of the source.
- Status: **EXPERIMENTAL — NOT AN IDENTITY-PRESERVING DERIVATIVE; NOT APPROVED FOR VIDEO OR CANONICAL PACK**.
- Decision: do not mistake visual resemblance for identity locking. Keep the studio candidate as the sole provisional face reference. Further independently generated scene portraits are paused until a genuine source-linked edit workflow is available and its lineage can be verified.


## 13. LEO archive candidate inspection — 2026-12-01

Three private Library images listed in the asset registry were materialized and visually inspected at full resolution on 2026-12-01. The original image bytes remain in the private Library; only identifiers, hashes, dimensions, and visual QA notes are recorded here.

| Candidate ID | Exact asset / Library file ID | Library created (UTC) | SHA-256 | Dimensions |
|---|---|---|---|---|
| `LEO-CAND-ARCH-001` | `Leo on a Parisian Luxury Balcony.png` / `file_00000000858c82109069993facf40c0d` | 2026-11-21 09:42:45 | `3bb8417a6601401ec52a770c66552a2846e44a35eed88655e831a9e61778cacb` | 1199 × 1312 |
| `LEO-CAND-ARCH-002` | `Confident Portrait Overlooking Paris.png` / `file_000000007798821094b376c2c2e19980` | 2026-11-21 09:50:54 | `a1cb0ea90f24639a1f6c7462fdb3ba57fe0a050e622856af2e11e2cca9d81b6a` | 1199 × 1312 |
| `LEO-CAND-ARCH-003` | `Elegant Portrait in a Luxurious Interior.png` / `file_0000000023b08210ad32808058757ead` | 2026-11-21 09:52:58 | `54e4e73ca2c955d4ba583d30d77dc5e2759216715fb5bcd76e3aaba2887321cf` | 1024 × 1536 |

### Direct visual inspection

- **001:** Adult man, dark wavy hair, short natural-looking beard/stubble, dark navy shirt, light trousers, seated/leaning on a Paris balcony. Face is unobstructed; one forearm/hand is visible near the railing. The wider framing provides more body and neck/shoulder evidence than a close portrait.
- **002:** Adult man with a very similar broad visual concept to 001: dark wavy hair, short beard/stubble, dark navy shirt, seated in a Paris-view interior. Face is unobstructed; forearms cross the lower foreground. The pose gives some hand/arm evidence but introduces perspective distortion in the foreground.
- **003:** Adult man with a similar dark wavy hairstyle and short beard/stubble, wearing a black tailored suit and shirt in a warm luxury interior. Neutral direct-facing portrait with unobstructed face and visible jaw-to-neck transition; hands are not prominent. This is the cleanest neutral face crop of these three for visual comparison, not an approval decision.

### What this inspection establishes — and does not establish

- The user explicitly selected **`LEO-CAND-ARCH-003`** and rejected **`LEO-CAND-ARCH-001`** and **`LEO-CAND-ARCH-002`**. This exact-ID decision was confirmed in chat on 2026-12-01.
- The selected asset is `Elegant Portrait in a Luxurious Interior.png`, Library file ID `file_0000000023b08210ad32808058757ead`, SHA-256 `54e4e73ca2c955d4ba583d30d77dc5e2759216715fb5bcd76e3aaba2887321cf`, PNG 1024 × 1536.
- `LEO-CAND-ARCH-003` is the user's **preferred baseline** over 001 and 002, but the user says it still looks unnatural and needs subtle changes to become more natural. Treat it as a provisional identity anchor for refinement, not as a final naturalistic reference.
- `LEO-CAND-ARCH-001` and `LEO-CAND-ARCH-002` are **REJECTED** and must not be used as LEO references, derivatives, or image-to-video inputs.
- The selected image shows an adult man with dark wavy hair and short beard/stubble, wearing a black tailored suit in a warm luxury interior. It is the cleanest neutral face crop of the three. Rendering is polished/editorial rather than proven natural live-action; later realism checks must inspect skin microtexture, eye detail, hairline, face-to-neck continuity, hands, and identity stability across controlled angles.
- The selected image may be used as the single source face anchor for controlled reference-pack preparation. Do not generate unrelated text-to-image portraits and label them the same LEO. Any derivative must be source-linked to this exact asset and pass side-by-side identity comparison. If source-linked editing/lineage cannot be verified, stop rather than invent a matching face.
- This is not authorization for paid generation, image-to-video, production episodes, or release. The overall producer gate remains **BLOCKED** until LUNA's exact reference is approved and both characters pass their complete identity, anatomy, realism, and continuity gates.

### Approval record — LEO face anchor

- Character: LEO
- Candidate reviewed: `LEO-CAND-ARCH-001`, `LEO-CAND-ARCH-002`, `LEO-CAND-ARCH-003`
- Selected exact candidate: `LEO-CAND-ARCH-003`
- Exact asset: `Elegant Portrait in a Luxurious Interior.png`
- Library file ID: `file_0000000023b08210ad32808058757ead`
- SHA-256: `54e4e73ca2c955d4ba583d30d77dc5e2759216715fb5bcd76e3aaba2887321cf`
- User decision: candidate 003 is better than candidates 001 and 002; 001 and 002 rejected. User additionally states 003 is still unnatural and requires subtle naturalizing changes.
- Decision date: 2026-12-01
- Status: **PREFERRED PROVISIONAL BASELINE — NATURALIZATION REQUIRED; NOT FINAL APPROVAL**
- Known limitations: no verified source lineage for derived views; original is polished/editorial and still needs more natural skin/lighting/detail.

### Next controlled action

Use this exact approved asset as the only LEO face anchor for a source-linked three-quarter view test. Preserve facial geometry, hairstyle/hairline, eye appearance, beard pattern, skin texture, jaw, and jaw-to-neck transition. Compare directly against the source before any further view. Keep generation and video gates blocked if the edit lineage or identity match cannot be demonstrated.


### 2026-12-01 — Naturalization feedback and failed edit lineage

- User clarified that LEO-CAND-ARCH-003 is only the best of the three candidates; it is still too unnatural. They want subtle changes that make him look more like a real person while retaining the appeal and identity direction of 003. Candidates 001 and 002 remain rejected.
- Two exploratory images were generated during this turn, but both returned `parent_gen_id: null` and `edit_op: null`. They are independent generations, **not edits of LEO-003**, and are not accepted as LEO derivatives or replacement references. Do not use them in the character pack or video pipeline.
- Process correction: do not claim a source-linked edit unless the image tool returns verifiable source lineage. If the tool cannot edit the exact private source image, stop and use a genuine image-edit workflow that accepts the source asset; do not keep prompting independent portraits and calling them LEO.
- Refinement target: preserve the recognizable face geometry, hairline and wavy dark hairstyle, eye appearance, beard pattern, jaw and jaw-to-neck relationship. Make only subtle changes to reduce editorial perfection: realistic skin pores and microtexture, slight natural asymmetry, fine facial hair, less retouched under-eye/cheek detail, softer plausible lighting, and more natural expression. Do not change age presentation, ethnicity, facial proportions, or overall masculine styling.
- Current status: LEO-003 is the preferred provisional baseline only. Naturalistic reference approval, multi-angle pack, and all image/video production gates remain blocked.


### 2026-12-01 — Character appeal / “face charm” requirement

- User clarified that realism alone is not sufficient: both LUNA and LEO should have **more facial charm and stronger model-level attractiveness**. The intended quality is a memorable, appealing, charismatic face — not merely technically realistic skin.
- Apply this as a separate review axis for both characters: (1) eye appeal and expressive gaze; (2) warm, engaging expression with a subtle hint of playfulness; (3) harmonious, photogenic facial balance; (4) distinctive charisma that remains recognizable; and (5) believable, non-plastic skin and anatomy.
- Improve appeal through restrained refinements only. Avoid exaggerated proportions, generic beauty-filter faces, over-sharpened jawlines, oversized eyes/lips, or glossy/plastic skin. Preserve each character's identity anchor and natural age presentation.
- For LEO-003 specifically, the target is **more handsome, engaging and charismatic as well as more natural**, while preserving his recognizable identity. This is a refinement goal, not permission to replace the source with an unrelated portrait.
- This appeal criterion does not relax the source-lineage requirement: any claimed edit must demonstrably use the exact source image. If no verifiable source-linked editing route is available, do not generate a substitute and do not claim the edit was completed.
