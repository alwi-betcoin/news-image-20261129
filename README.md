# The Sunday Meridian

[![make.fun · news-image-20261129](https://make.fun/badge/news-image-20261129.svg)](https://make.fun/bounty/news-image-20261129?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261129)
[![rank](https://make.fun/badge/news-image-20261129/alwi-betcoin/news-image-20261129/rank.svg)](https://make.fun/bounty/news-image-20261129/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261129)
[![reward](https://make.fun/badge/news-image-20261129/alwi-betcoin/news-image-20261129/reward.svg)](https://make.fun/bounty/news-image-20261129?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261129)

A one-day newspaper front page for **Sunday, 29 November 2026**: 43 stories
from six continents, drawn and laid out entirely in code.

## The day

- **Spain votes today** — a snap general election, 38.7 million eligible,
  350 Congress seats, 176 for a majority.
- **Trump meets Putin today** — a summit in Anchorage aimed at a Ukraine
  ceasefire, 11:30 local time.
- **OPEC+ meets on 2027 quotas** — ministers gather in Vienna with Brent at
  $96.57, a rollover expected through Q1 2027.

Around them: twelve framed stories from Jerusalem to Manila, a world map
with twelve numbered pins, a by-the-clock timeline in UTC, a Day in Numbers
strip, and twenty-eight more stories under "Also on Sunday".

## How it is built

- `gen.js` — Node standard library only. It paints the whole 1024x1024
  sheet from a hand-drawn bitmap font, a data-driven scene painter, and a
  small PNG encoder written in the same file. No network, no images loaded
  from anywhere. Run it twice and the bytes are identical.
- `main.py` — Python standard library only. It validates the sheet
  (signature, IHDR, per-chunk CRCs, full IDAT decompression, IEND, no
  trailing bytes, 1024x1024, under 1 MiB) and then publishes the validated
  bytes as `entry.png` in the output directory with a single write.
- `entry.png` — the finished front page.

## Run it

```sh
node gen.js            # renders entry.png
python3 -P -s main.py  # validates and publishes entry.png to ./output
```

## Sources and date check

Every story happened, or was first reported, on Sunday 29 November 2026
in some timezone. Items first reported late on 28 November UTC that
carried a 29 November IST timestamp are included under that rule and
flagged in the research notes; outcomes of the day's big scheduled events
(the Spain vote, the Anchorage summit, the OPEC+ meeting, the Davis Cup
final, the Qatar Grand Prix, Arsenal v Manchester City) were not yet known
when the page was drawn, so only the events themselves are shown. Stories
that belong to 28 November — the Los Angeles 5.0 quake, the Kunar school
blast, Taiwan's local elections, the El Nino floods — were deliberately
left out.

Sources: Reuters, AP, AFP, BBC, Al Jazeera, Bloomberg, NYT, Chess.com,
ATP, Premier League, BBC One.

## Bounty

https://make.fun/bounty/news-image-20261129
