What 小可 hears with, on the user's own computer.

| Part | Version | Licence | From |
| - | - | - | - |
| Recognizer weights, X-ASR zh-en (GilgameshWind), as published by sherpa-onnx; the one she uses | 2026-06-03 | Apache 2.0 | https://huggingface.co/GilgameshWind/X-ASR-zh-en ; fetched at first start, not in the app |
| Other recognizer that can be chosen, Fun-ASR-Nano-2512 (FunAudioLLM, Alibaba Group), converted to ONNX int8 by sherpa-onnx | 2025-12-17 | Apache 2.0 | https://huggingface.co/FunAudioLLM/Fun-ASR-Nano-2512 ; fetched at first start, not in the app |
| sherpa-onnx C library (k2-fsa) | 2.0.4 | Apache 2.0 | https://github.com/k2-fsa/sherpa-onnx/releases/tag/v2.0.4 |
| ONNX Runtime (Microsoft) | 1.28.2, as shipped with sherpa-onnx 2.0.4 | MIT | https://github.com/microsoft/onnxruntime |

The weights' licence is stated on their model page, and the Fun-ASR project
says the model page decides. The archive's name says
"sense-voice" because it uses that program path; the weights are not
SenseVoice Small, which has a different licence.
