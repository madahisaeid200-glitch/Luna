# LUNA + LEO Vision Provider Selection Note

**Status: research and architecture decision only. No provider has been enabled, called, or authorized.**

## Decision

Do not use one general vision-language model as the sole authority for character identity. Split the work into two independent tracks:

1. **Scene and visual-quality assessment:** a multimodal vision model may inspect the exact candidate frame for composition, extra faces, visible anatomy defects, hands, clothing, lighting, reflections, and obvious artifacts. Its output remains advisory until calibrated and paired with human review.
2. **Character identity consistency:** use a dedicated face-detection/embedding/verification component with independently calibrated thresholds. Compare LUNA only with the approved LUNA anchor and LEO only with the approved LEO anchor. A language model's textual claim or self-reported confidence is not a biometric match.

## Current candidates worth evaluating (not selected)

| Track | Candidate | What it can contribute | Limitation / gate |
|---|---|---|---|
| General visual QA | Cloudflare Workers AI multimodal models, including Clef / Clef-flash and Llama 3.2 Vision | Image understanding and structured visual decisions | Not a calibrated face-identity verifier; must not unlock generation by itself |
| Face identity | A self-hosted face-analysis runtime such as InsightFace Server with operator-supplied weights | Face detection and embedding comparison while keeping image bytes in a controlled environment | Public pretrained InsightFace model weights are restricted to non-commercial research; commercial use requires separately licensed weights or another model with clear commercial rights |

## Licensing and privacy stop conditions

- InsightFace states that its inference code is MIT-licensed, but its distributed pretrained model weights are for non-commercial research; commercial deployment requires separate licensing. Do not bundle or deploy its default pretrained weights in a monetized LUNA pipeline without written rights covering the exact model.
- Treat source anchors, generated face crops, and face embeddings as sensitive assets. Keep them private, encrypt in transit and at rest, restrict service access, avoid logging image bytes or embeddings, and define retention/deletion controls.
- Before any external vision service receives reference or scene bytes, document its data-processing terms, retention, training-use policy, region, subprocessors, and cost. No such transfer is approved by this note.

## Recommended evaluation sequence

1. Keep all generation and provider routes locked.
2. Evaluate general visual QA separately from face-identity verification using synthetic/consented fixtures only.
3. For identity verification, obtain a commercial-use license for the exact weights or select a model whose commercial rights are explicit. Pin model and preprocessing versions.
4. Build a consented evaluation set with same-identity variations and hard negatives. Measure false-accept and false-reject rates separately for LUNA and LEO across pose, expression, lighting, blur, resolution, and camera distance. Do not assume a generic 0.90 score is meaningful.
5. Keep anatomy, hand quality, face/neck continuity, body proportions, motion coherence, temporal consistency, and photorealism as separate quality gates with human review.
6. Only after isolated Preview storage, Access, budget isolation, privacy, licensing, and negative tests are verified should a separately approved capped pilot be considered.

## Explicit non-goals

- This note does not choose a vendor or model.
- It does not create credentials, configure Cloudflare, provision storage, or change bindings.
- It does not upload reference images or call a vision endpoint.
- It does not approve LUNA/LEO candidate anchors or enable image/video generation.

## Sources

- Cloudflare Workers AI model catalogue: https://developers.cloudflare.com/workers-ai/models/
- Cloudflare decision models and multimodal inputs: https://developers.cloudflare.com/workers-ai/concepts/decision-models/
- InsightFace licensing and model-weight distinction: https://github.com/deepinsight/insightface
- InsightFace commercial licensing information: https://www.insightface.ai/
