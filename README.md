# Feelings Wheel

[Open Feelings Wheel](https://lamchau.github.io/feelings-wheel/) when you know something is going on but don't quite have words for it. The wheel helps you move from a broad feeling to a more specific word, then decide what, if anything, you want to do with that information.

## Why name a feeling?

Putting an emotion into words is called **affect labeling**. Telling similar feelings apart is called **emotion differentiation**. For example, feeling annoyed and feeling betrayed can both fall under anger, but they might prompt different responses. An interruption might call for a short break or a request for quiet. Feeling betrayed might call for time to think about what happened and what would help rebuild trust.

The wheel groups words so you have somewhere to start. The groups are suggestions. There is no correct answer, and a more specific word is useful only if it fits. You can feel angry and relieved at the same time, use a word that isn't on the wheel, or leave the feeling unnamed. Naming it doesn't have to make it go away.

## A short check-in

The [Instructions page](https://lamchau.github.io/feelings-wheel/instructions.html) is a standalone guide you can share.

1. **Notice what happened.** Pick a moment and describe it in plain terms: “A friend canceled our plans at the last minute.” If it helps, notice sensations such as a tight jaw or heavy shoulders. Treat them as clues rather than proof of any particular feeling.
2. **Start broad, then try a more specific word.** Begin with the closest feeling family. Try saying “I feel ___” with a few nearby words. “Angry” might fit at first, and “let down” might describe the experience more closely. Stop at the first useful word. If two fit, keep both.
3. **Separate the feeling from the story.** “I feel let down” describes your experience. “They don't care about me” is an interpretation. You can take the feeling seriously while leaving room for information you don't have.
4. **Ask what matters and choose one small response.** You might have been looking forward to time together, or you might need more notice next time. A response could be taking a pause, asking to reschedule, or telling your friend how the change affected you. Doing nothing for now is also an option.
5. **Reflect later if it helps.** Try a sentence: “When ___ happened, I felt ___. What mattered to me was ___. I might ___.” If you notice the same feeling in similar situations, consider what the situations have in common. Treat a pattern as a prompt for reflection, not a diagnosis.

Use the wheel for pleasant feelings too. For example, after finishing a hard task, you might notice that “proud” fits better than “happy.” Ask what you're proud of so you can give yourself credit for it.

## Limits and privacy

The wheel is a tool for reflection, not a diagnosis or a substitute for therapy. If a check-in feels overwhelming, it's okay to stop. If distress persists or gets in the way of daily life, consider talking with a mental health professional.

Saving a check-in is optional. Saved check-ins stay in your browser. Exported JSON backups contain feeling choices and timestamps, so store or share them carefully. Clearing browser data can erase saved check-ins.

## Background and further reading

This app is based on [Calm's Feelings Wheel](https://blog.calm.com/blog/the-feelings-wheel). Dr. Gloria Willcox published the [original Feeling Wheel](https://doi.org/10.1177/036215378201200411) in 1982.

- Lieberman et al. (2007), [Putting Feelings Into Words](https://pubmed.ncbi.nlm.nih.gov/17576282/), a laboratory study of affect labeling.
- Kashdan, Barrett, and McKnight (2015), [Unpacking Emotion Differentiation](https://doi.org/10.1177/0963721414550708), a review of research on distinguishing similar emotions.

## Local development

See [Design](docs/DESIGN.md) for the app's UX, storage, and publishing decisions.

Install Node.js 22.12 or newer and [just](https://just.systems/), then run:

```sh
just setup
just dev
```

Open <http://127.0.0.1:4173/>. Run `just` to list all commands. To run the unit and browser tests:

```sh
just browser-setup
just check
```

## Publishing

The **Test and deploy** workflow runs unit tests, desktop and mobile Playwright tests, and the production build. Pull requests run checks without publishing. On `main`, the workflow deploys the tested build to GitHub Pages once Actions publishing is enabled.

To switch from branch publishing, select **GitHub Actions** under **Settings → Pages → Build and deployment → Source**, then run **Test and deploy** on `main` from the **Actions** tab. Until the switch, Pages serves `gh-pages` and `just deploy` is the manual publishing path. After the switch, rerun the workflow to redeploy.
