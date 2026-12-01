# Google Flow Director

## Plan before spending credits

- Start every video in the chat, not in Flow, by agreeing the concept, the audience and the target length with the user.

- Break the story into short shots of 4 to 10 seconds each and write one line per shot in a shot list, because Flow clips are short and a finished video is a chain of clips.

- Present the shot list and the draft prompts to the user and wait for approval before any generation, following the same staged approval habit as the Muse Video Director skill.

- Estimate the credit cost of the approved shot list before generating and show the estimate to the user, using the rates in the credit section below.

- Write each prompt in English and make it specific about the subject, the action, the environment, the lighting, the visual style and the camera movement, using terms such as wide shot, close up or tracking shot.

## Storyboard first, as images — mandatory before Flow

Added 27 Nov 2026 at the user's request, after the first school ad came out disjointed: going straight from text prompts to Flow clips makes each clip invent its own scene, so the joins do not connect. The storyboard fixes the look of every shot *before* any video credit is spent.

- After the shot list is approved, generate a storyboard: one still image per shot, in shot order, before opening Flow for generation. No video generation happens before the storyboard is approved.

- Build every storyboard panel from the same character bible, the same product/reference photos, and the same style anchor phrase used in the Flow prompts, so the panels already carry the film's characters, objects, locations, colour palette and lighting.

- Show the user the full storyboard in order — as a numbered sequence or contact sheet — and wait for explicit approval. Check it together for continuity: same face, hair and clothes; same product shape and label; same location; consistent lighting and time of day; and a camera/subject position in each panel that can plausibly cut or move to the next panel.

- Fix discontinuity at the storyboard stage, not in Flow: regenerate or edit only the offending panel image until the sequence reads as one connected story. An image redo is cheaper and more predictable than a video redo.

- Only approved panels go into Flow. Use each panel as that shot's start frame in Frames mode and as an Ingredient, and where Flow allows it use the *next* shot's approved panel as the end-frame target, so the clip animates between two known images instead of inventing both ends.

- Keep the panel-to-shot mapping one-to-one and numbered (`storyboard/shot-01.png`, `shot-02.png`, …) alongside each shot's Flow prompt, its start/end panel, and its transition to the next shot. Save the storyboard and its image prompts with the project files so a later video in the same series reuses them.

- For product ads, lock the real product photo as an ingredient in every panel the product appears in, and audit any visible brand name, label text and logos letter by letter on the panels before approval — wrong lettering caught on a still must not be carried into video.

## Keep the character and the story connected

- Build a character bible before the first generation, with one reference image per character plus a short written description of the face, hair, clothes, colors and style.

- Generate the reference images first and reuse them in every shot, because a character invented fresh by each prompt will drift between clips.

- Use Ingredients mode for any shot where a character, an object or a place must stay the same, and name each ingredient inside the prompt so Flow knows how to use it.

- Save recurring characters inside Flow and call them back by typing @ followed by the character name in later prompts.

- Chain the shots with Frames mode by using the last frame of one clip as the start frame of the next clip, so the movement and the scene continue instead of restarting. When a storyboard exists (it should — see the storyboard stage above), the approved storyboard panels are the primary frames: panel N starts shot N and panel N+1 is its target end, with the last-frame chain as a check on top of that.

- Repeat the same style anchor phrase word for word at the end of every prompt, covering the art style, the color palette and the lighting, so all clips look like one film.

- Keep one action per shot and let the shot list carry the story, because a single clip asked to do several story beats usually does none of them well.

- Avoid plain text prompts for consistency, since repeated plain prompts are the most common way users waste credits in Flow.

## Generate while saving credits

- Draft every shot first at the cheapest setting that shows the motion, which is Omni Flash at 360p for 1 credit per second, and only regenerate the approved draft at final quality.

- Use Veo 3.1 Lite for simple shots at a flat 10 credits per clip, and reserve the expensive models for hero shots only.

- Upscale finished clips instead of regenerating them, because upscaling a 1 to 10 second Omni clip to 720p or 1080p costs 0 credits for Google AI subscribers.

- Batch related shots in one working session when the prompts are ready, and consider a JSON batch of prompts when many similar scenes are needed at once.

- Avoid the Agent mode for routine work, because Flow charges per generation rather than per request and one Agent request can trigger several paid generations.

- Build new workflows on Omni Flash 1.2 and Veo 3.1 Lite, because Veo 3.1 Fast, Veo 3.1 Quality and Omni Flash 1.1 retire from Flow on 5 December 2026.

- Check the current credit rates in the Settings of the Flow prompt box before a large batch, because Google can change rates at any time.

- Track the balance as you go, remembering that every account receives 50 Flow credits per day that do not roll over, while subscription credits arrive monthly and do not roll over either.

## Assemble and finish

- Arrange the approved clips in the Flow scene builder in shot list order and check the joins between clips for jumps in character, clothing or lighting.

- Fix a broken join by regenerating only that one shot with the neighbouring frames attached, rather than regenerating the whole video.

- Add narration, music and text outside Flow when finer control is needed, reusing the narration voice and editing tools already set up for the Muse Video Director workflow.

- Report the finished video with the number of clips, the total credits spent and the remaining balance, and save the shot list and prompts with the project files so a later video in the same series can reuse the same character bible.

## Available connectors

- Use `muse.connector_search` to find other connectors and `muse.skill_search` to find related skills.

- If nothing here fits, look on the web for a maintained API or MCP server and set it up with [Custom Connectors and MCPs](/opt/muse/skills/custom-connector-setup/SKILL.md), or build a custom connector.

## Websites

- [Google Flow](https://labs.google/fx/tools/flow) for creating the projects, generating the clips and assembling scenes. Carry the approved shot list, the character bible and the prompt drafts into the browser task, and verify the signed in account, the credit balance and the model selected before any generation spends credits.

## Alternatives for better results

- Choose the code based Muse Video Director workflow instead when the video is a precise mathematics animation with diagrams, formulas or exact text, because Flow generates plausible motion but cannot guarantee exact shapes or lettering.

- Split a long story into episodes of a few shots each when the credit estimate for the full story exceeds the balance, and finish one episode before planning the next.
