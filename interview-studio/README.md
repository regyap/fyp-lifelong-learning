# AIJA Interview Studio

A separately runnable extension of the original AIJA FYP. It adds a role-protected navigation page in the existing React app; the studio itself is a local, opt-in practice service, with no dependency on the original database or credentials.

## Run the demo (Windows PowerShell)

From the repository root:

```powershell
git switch feature/interview-studio
py -3.12 interview-studio/server.py
```

Open http://127.0.0.1:8765 in Chrome or Edge. No API key, database, or Python packages are required for the local text demo. Use the mode selector to be the candidate or the interviewer of a fictional candidate. The local demo uses deterministic prompts and literal excerpt matching, not a language model.

## Optional GPT Astra and YOLO

Use a separate environment. With uv installed (recommended for managed Windows devices where pip.exe can be blocked):

```powershell
cd interview-studio
uv venv --python 3.12
uv pip install -r requirements.txt
$env:OPENAI_API_KEY = Read-Host "OpenAI API key" -MaskInput
$env:OPENAI_MODEL = "gpt-6.3-astra"
$env:YOLO_POSE_MODEL = "yolo26n-pose.pt"
.\.venv\Scripts\python.exe server.py
```

PowerShell 5.1 does not support Read-Host -MaskInput; use a secure secret injection method or PowerShell 7 instead. Never commit an API key. On Linux/macOS activate the venv normally and export the variables in your session. Astra mode requires an account/key with access to the selected API model; inference is billable. Use another compatible model via OPENAI_MODEL if Astra is unavailable.

The first pose inference can download weights from Ultralytics; prefetch approved model weights on an internet-connected system, or point YOLO_POSE_MODEL to an approved local file. Verify the model/package license before commercial deployment. Optional dependencies are not needed for demo mode.

## Workflow

- **Candidate mode**: AI asks a question, human answers using editable browser speech recognition or text, AI asks a follow-up.
- **Interviewer mode**: Human asks questions, AI answers as a clearly fictional candidate based on the supplied fictional profile.
- **Evidence agent**: Compares a candidate answer to a supplied resume excerpt or other source. Exact source matching is validated in code. Related excerpts and clarification questions are not findings of fact. No source is independently authenticated.
- **Communication coach**: Suggestions about STAR structure, specificity, and clarity. No suitability score or hiring recommendation.
- **YOLO pose**: Enable camera, then separately start YOLO. The backend processes small JPEG frames in memory using pretrained COCO pose keypoints. It shows shoulder-line geometry relative to the image, confidence-filtered visible landmarks and a skeleton overlay. Not a medical, emotional, honesty, or employment assessment. Camera angle and occlusion can affect the readings.
- **Speech/caption comparison**: Browser speech recognition (may contact the browser provider) and speech synthesis. Captions are editable. An independently obtained visual-speech caption can be pasted and compared for normalized text equality. Automated visual speech recognition (lip reading) is NOT implemented, and transcript differences are NOT evidence of deception.

## Architecture

```mermaid
flowchart LR
 A[AIJA Student / Recruiter] --> B[Local Interview Studio]
 B --> T[Editable transcript]
 T --> D[Dialogue agent]
 D --> E[Evidence agent]
 D --> C[Communication coach]
 S[Supplied source] --> E
 B --> W[Optional webcam]
 W --> Y[Local YOLO pose]
 Y --> V[Framing visualization only]
 E --> R[Source excerpts and clarifications]
 C --> R
```

The text agents use independent prompts and the Responses API when Astra is selected. The review and coaching calls run concurrently after the dialogue agent. No pose information is sent to the language model. The local demo uses rule-based approximations. There is no data persistence or session recording; closing/reloading clears page memory. Model requests send user-approved text with store=false, but provider processing/retention policy still applies. Browser speech recognition and synthesis availability varies; use text as a fallback.

The server binds only to 127.0.0.1 and validates Host/Origin; no cross-origin API or iframe is enabled. Do not expose this development server on a network. A production deployment would need authentication, access controls, consent and retention controls, security review, model license review, accessibility evaluation, and independent evidence verification. Keep webcam measurements separate from any hiring workflow.

## Verification

```powershell
py -3.12 -m unittest discover -s interview-studio/tests -v
node --check interview-studio/static/app.js
```

Automated tests cover both demo roles, evidence abstention and quote validation, Astra consent and mocked multi-agent orchestration, keypoint geometry and low-confidence abstention. Live GPT calls, real YOLO weights, visual-only speech recognition and physical webcam use require external services/hardware and are not validated by the unit tests.

## Existing repository security

The original Git history appears to contain service-account and database credential material. Revoke and rotate exposed credentials, review audit logs and remove credentials from history as appropriate before deployment. Do not use legacy credentials with this extension. This branch intentionally leaves the original app and its history intact rather than attempting a destructive history rewrite.

## References

- OpenAI Responses API: https://developers.openai.com/api/docs/guides/text?lang=python
- Ultralytics pose: https://docs.ultralytics.com/tasks/pose/
- Scientific caveat: Vrij et al. (2019), https://pubmed.ncbi.nlm.nih.gov/30609913/ — nonverbal deception cues are unreliable.
