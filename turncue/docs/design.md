# Design notes

## The choice a learner faces

Picture a Deaf learner watching a signed explanation of a paper fold. If the corner turns over while their eyes are on the teacher, they may need to rewind to identify which layer moved. The situation is different from a spoken explanation someone can follow while watching the object.

The design takes inspiration from work on divided visual attention in instruction, including [ClassInFocus](https://www.cs.cmu.edu/~jbigham/pubs/pdfs/2009/classinfocus.pdf) and [research on visual attention in education](https://pmc.ncbi.nlm.nih.gov/articles/PMC4886316/). The references motivate a design question. They do not establish the effectiveness of TurnCue.

## What a learner controls

The instructor can author a whole class without manually matching every sentence to an action. The student can replay the original explanation, isolate the demonstration, slow it down and stop after every step. Controls stay outside the signing image. Text supplements the original signed instruction. A click, a tap or a keyboard action is sufficient for playback. No sound is required.

## What to validate next

A reasonable next test would invite and compensate Deaf teachers and ASL users to help choose a low-risk lesson. With consent, compare conventional simultaneous playback and alternating playback in counterbalanced order. Observe missed steps, voluntary rewinds and self-reported effort. Ask which material benefits from seeing both tracks together and where the pause is intrusive. Do not mistake fewer rewinds for comprehension. No participant results are claimed.

On the authoring side, compare suggested cuts with a fluent signer's boundaries. Measure time to the first shareable lesson and the number and magnitude of corrected cuts. Motion is a weak clue when a camera pans, pauses are absent, or instruction and action order differ. Those clips can use manual editing. No automatic match is approved by default.

## Verification scope

Unit tests use deterministic motion traces and mock provider responses. Browser checks use a generated color pattern, the practice clips and synthetic timings. The walkthrough demonstrates the editor and standalone player. The practice clips do not exercise sign language recognition. A separate live test used a three-second non-signing control on December 26. See the README for the result and limits. Translation quality still needs a consenting signer and review by fluent ASL users.
