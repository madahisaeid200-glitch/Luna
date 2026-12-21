# Visual Asset Inspection — 2026-12-21

## Scope and method
Read-only inspection of five Library image files retrieved from the user's LUNA project Library on 2026-12-21. The original Library files were not edited or deleted. No image-generation provider, Worker, quota, or production deployment was used.

## Confirmed duplicate contact sheets
The following two Library items are byte-identical (SHA-256 verified):
- `luna_candidates_contact.png` — Library ID `libfile_f7509bbaed98819199ff0b64fcb179bb`; file ID `file_0000000020b48210bb91df26324ba7a3`; created 2026-12-14 11:32:44 UTC.
- `luna_candidates_contact(1).png` — Library ID `libfile_346c3758b1688191a6cb1b8b79ffd440`; file ID `file_000000000bb48210a8c0e411e57c18af`; created 2026-12-14 11:32:46 UTC.
- SHA-256 for both: `926f6693171f7f86fac350335cab90e5fa571caf11f375687d68aa5d52c06072`.

These are duplicate copies of the same 3×3 contact sheet, not two independent candidate sets. The contact sheet visibly contains:
- LUNA candidates: “Luna’s Elegant Parisian Night Portrait”, “Professional Studio Headshot”, “Professional Studio Portrait”, “Elegant Woman in Luxurious Interior”, “Elegant Luna Portrait with White Roses”, and “Elegant Studio Beauty Portrait”.
- LEO candidates: “Relaxed Portrait in a Modern Lounge”, “Refined Portrait in a Sophisticated Study”, and “Cinematic Portrait in Black Attire”.

The sheet includes several hand-near-face LUNA poses. The file titled `Professional Studio Portrait.png` is already explicitly recorded as REJECTED in the project lineage; do not reintroduce it from the contact sheet.

## Individually inspected candidates
1. `Elegant Luna Portrait with White Roses.png`
   - Library ID: `libfile_c4324608a93c81918ff7cde3a0b07b6a`
   - File ID: `file_00000000fd7c81f5b01c0f57c128e7d0`
   - SHA-256: `a8cb4a311c9ef90ce54ff5dfca6b20ab08d4e640bd327bd1a41350e20db915e5`
   - Visible: single adult woman, long chestnut-brown hair, light hazel/greenish eyes, black off-shoulder top, jewelry, hand supporting cheek. The hand/cheek occlusion makes it a weak first motion-test source. Status remains UNVERIFIED.
2. `Cinematic Portrait in Black Attire.png`
   - Library ID: `libfile_05a47c183620819198f5081dacad371f`
   - File ID: `file_000000005e90824392cba3f379280a23`
   - SHA-256: `f259d881a47259aba3e4f71debfbe40ba6ff999e07ce9473b6ee84bd32c9bb89`
   - Visible: single adult man, dark wavy hair, subtle stubble, black tailored clothing, direct portrait; hands do not obscure the face. Technically more suitable for a neutral portrait test than the hand-near-face male candidate, but canonical identity and user approval are unverified.
3. `Elegant Couple Portrait in a Luxe Interior.png`
   - Library ID: `libfile_67a75db1d9a08191b74773d6f79b6050`
   - File ID: `file_000000009e948210be68fc6fbfaa986a`
   - SHA-256: `a6ad29f6c647ed4ce6976f28d07f77c219c10c45e9e4674236529c6f98e5bd0f`
   - Visible: one adult woman and one adult man in a close two-shot, both faces unobscured; woman has chestnut-brown hair and light eyes; man has dark wavy hair and stubble. This is a useful pair-comparison candidate, not an approved canonical reference. It cannot replace separate clean portrait anchors without explicit user approval.

## Decision and production gate
- No asset was promoted to APPROVED.
- No candidate was deleted. Unapproved items remain preserved as evidence and must stay excluded from production-bound canonical inputs.
- Canonical LUNA and LEO references remain UNVERIFIED.
- The contact sheet duplication is confirmed; it must not be counted as additional candidate coverage.
- Next: reconcile this visual inventory with the original conversation turns to map exact user feedback to exact images. Then present a small, unambiguous shortlist for explicit approval. Only after approval should the project store immutable private canonical assets and test motion.

## Historical conversation reconciliation — 2026-12-21

A targeted retrieval of the prior LUNA project conversations was performed after the visual inspection.

Confirmed:
- On 2026-11-19 at 08:24 UTC, the user explicitly rejected the then-shown LUNA and LEO faces and complained that the faces changed between generations. The retrieved conversation record does not contain an attachment, filename, Library ID, or image identifier for those exact images.
- The user requested both characters be very attractive at 08:25 UTC; this is a design constraint, not approval of any candidate.
- On 2026-11-21, the user described an existing LEO version as unattractive/not handsome, then said a revision was better but still needed to look more natural. The retrieved record does not identify exact image files for those statements.
- The dark-hair/light-eye LUNA direction was an experiment request, not approval of a resulting asset.
- On 2026-11-25, the user explicitly objected to using old archive images as official references and required chronology-based recovery of the original designs.

Therefore, no current Library portrait can be mapped conclusively to the rejected/“better” feedback. Do not select or promote the black-attire LEO portrait, white-roses LUNA portrait, or couple portrait on the basis of these comments. The only safe next step is to recover the exact images from the original conversation attachments if available; if not, report the mapping as unavailable and obtain explicit approval of a newly assembled shortlist.
