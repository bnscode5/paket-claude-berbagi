# Kaggle GPU Jobs

## Decide whether Kaggle fits the job

- Send a job to Kaggle when it needs a GPU or more compute than the local machine has and it can run unattended to completion, such as training a small model, batch inference, heavy OCR, or rendering.

- Keep jobs that need live interaction, the user's local files in place, or an always-on service on the local machine instead.

- Check the remaining GPU quota with the connector before a long job, and tell the user the estimate when a job could eat a large share of the weekly quota.

## Prepare the job

- Write the job as one self-contained Python script that prints its progress and writes every result to files in the working directory, because only files written there come back as output.

- Avoid depending on internet access during the run. The verified push path runs with internet off, so install nothing at runtime and rely on the libraries Kaggle preinstalls, such as PyTorch.

- Give the kernel a clear title and derive its slug from the title in slug form, because the push fails with an invalid slug error when the two do not match.

## Run and collect

- Push the script as a private kernel under the user's account with the connector, then poll the status every 20 to 30 seconds until it reports complete or error.

- Download the output files and read the run log before reporting success. A complete status with a CUDA error in the log means the job ran on CPU, not GPU.

- Report the result with the proof that matters, such as the GPU name from the log, the runtime, and the downloaded output files attached or linked.

## Handle the phone verification gate

- Treat a run that completes on CPU with a CPU build of PyTorch as the sign of an unverified account, not a broken push. Kaggle only enables GPU sessions after the account owner verifies a phone number in the account settings.

- Ask the user to complete the phone verification themselves, because the SMS code goes to their phone. Re-run the same kernel afterwards to get the real GPU result.

## Available connectors

- [Kaggle](~/workspace/custom-connectors/custom.kaggle/CONNECTOR.md) for pushing kernels to Kaggle, polling their status, downloading outputs, and checking the GPU quota.

- Use `muse.connector_search` to find other connectors and `muse.skill_search` to find related skills.

- If nothing here fits, look on the web for a maintained API or MCP server and set it up with [Custom Connectors and MCPs](/opt/muse/skills/custom-connector-setup/SKILL.md), or build a custom connector.
