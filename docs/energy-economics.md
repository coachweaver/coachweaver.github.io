# Energy economics, Pit Crew edition

A synthesis of the owner's research report (Dec 8, 2026) for our school: about 550 students, one gym, no cheer team, band or football, and pep rallies that run 27 show minutes inside a 30 minute Blazer Block. The report itself stays out of this public repo.

Kevin reads this same framework (`functions/src/prompt.ts`, the `ENERGY` block) and the example rallies below teach it.

## The idea in one line

**Crowd energy = attention + excitement + taking part + belonging − friction.**

Friction is anything that makes the crowd work harder than the moment is worth: waiting, confusion, embarrassment, not seeing or hearing, long explanations, tech trouble. Every segment either adds energy, holds it, or spends it. The job is not "make everything louder". It's protect momentum, create contrast, get people involved, and spend the quiet moments on purpose.

These are rules of thumb, not science. The research supports the reasons (shared attention, chanting together, familiar music, contrast, strong endings). The numbers are ours to test.

## What adds and what drains, for us

| Adds | Drains |
|---|---|
| Call and response, class roll call, "Let's go Blazers" | Announcements and long talk |
| Every class with a job during a game (chant, count, vote) | A game six people play and 500 watch |
| Class against class | Picking students who didn't volunteer |
| A confident MC with eye contact and short turns | An MC reading from paper |
| Familiar music, tested with students first | Dead air between segments |
| Pit Crew members out front leading each class | Two quiet segments in a row |
| A breather before the next peak | 27 minutes at maximum (nothing feels like a peak) |
| A familiar closer the whole gym does together | Ending on dismissal instructions |

Since we have no cheer team or band, **Pit Crew is the energy starter.** Stand where every class can see you and start the chants.

## How it maps to the app

- **Energy 1 to 5** on each segment is our estimate of what it adds. Rough guide from the report's scores: whole-crowd game or chant 5, performance or hype 4 to 5, recognition with music 3, a 30-second info item 3, a long talk block 1 to 2.
- **Crowd role** matters as much as energy. A game with crowd role "watch" is a warning sign.
- **Transition out** is where dead air hides. Every one should name music, movement or an MC line.
- The app's **energy warnings** catch a weak open, a weak close, two info segments in a row and two low segments in a row. They can't see crowd roles, dead transitions or forced picks. That's what the energy audit and Kevin are for.

## The 27 minute arc (a starting shape, not a rule)

| Show time | Job |
|---|---|
| 0:00 to 1:30 | Action right away: a chant, roll call or entrance |
| 1:30 to 6:00 | First peak |
| 6:00 to 9:00 | Short recovery: recognition, a quick story |
| 9:00 to 15:00 | Second peak: competition or a crowd challenge |
| 15:00 to 18:00 | Breather (the one info item lives here) |
| 18:00 to 24:00 | The biggest whole-crowd moment |
| 24:00 to 27:00 | The familiar closer |

**Talk:** most MC turns 15 to 30 seconds, explanations under about 45. Anything over a minute must earn it with a story, humor or the crowd doing something. Show a game while explaining it.

## The examples in the app

All four are demo events dated Apr 9, 2027 (off the shared calendar and out of every email), and each is saved as a template. Run `scripts/exampleRallies.ts` to rebuild or remove them (see the top of the file).

1. **Model pep rally** (25 of 27 min). Roll call opener, class relay, winter teams walk out, teachers vs students free throws, Spirit Week in 30 seconds, class noise battle, "Let's go Blazers" sendoff. Every game gives the bleachers a job, it peaks twice, breathes, saves the whole-gym moment for late, and ends on a chant. The walk-out is Not ready until someone adds the name list link, which shows the gate working.
2. **Bad example: The announcement sandwich.** Opens with 4 minutes of talk, reads every fall athlete's name, and closes on reminders. The app catches this one: weak open, weak close, two info in a row, two low in a row.
3. **Bad example: The spectator show.** Every segment is Ready and the app says "No warnings", yet 15 people play while everyone else waits. Crowd role is "watch" on every segment, the MC picks students who didn't volunteer, and every transition is dead air (carrying chairs, mopping pie). Lesson: the warnings are not the whole check.
4. **Bad example: The wall of noise.** Every segment at energy 5, three games and a video with no breathers, strobe lights and the speaker maxed, 2 minutes over the clock, and it ends on dismissal. Lesson: without contrast nothing feels like a peak, and safety is part of the plan.

## Five minute energy audit (for the meeting)

Mark each segment **+** adds, **0** holds, **−** drains. Then ask:

1. Does it start with a plus?
2. Are there two minuses in a row?
3. Does every game give the crowd something to do?
4. Is any transition longer than it needs to be?
5. Is the last segment one of the strongest?

Good discussion questions: Which is worse, a boring 90 second speech or a chaotic 30 second transition? Can a segment be important and still drain energy? How do we involve quiet students without forcing them? What should the last 60 seconds make people feel?

## Measure our own crowd

There's no proven "recovery time" or attention span to build on. After each rally the debrief asks for the best moment and what to change. Over time those answers, not the report's numbers, should set our energy ratings.
