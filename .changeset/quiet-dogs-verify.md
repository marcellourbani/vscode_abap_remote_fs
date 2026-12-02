---
"vscode-abap-remote-fs": patch
---

Gate single-object activation verification and omitted-method recovery behind the default-off experimental setting abapfs.activation.experimentalVerification. Reuse edit verification's conservative source comparison, parse method boundaries safely, preserve the pre-activation recovery snapshot, verify recovery writes and active source, and defer success notifications until recovery completes.
