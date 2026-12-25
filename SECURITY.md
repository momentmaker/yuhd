# Security

Please report security problems privately, through [GitHub's private report form](https://github.com/momentmaker/yuhd/security/advisories/new), not in a public issue. Say what you found, how to reproduce it, and what someone could do with it.

The version that matters is the one running at [yuhd.com](https://yuhd.com). Its footer names the commit.

These matter most:

- **AI provider keys.** With your own key, your browser talks straight to the provider, and yuhd's server should never see the key. If you choose "Remember on this device", it is kept in that browser's local storage. Anything that lets another site or script read it is serious.
- **Birth details, charts and readings.** They stay in the browser unless you ask for a free reading. That chart passes through yuhd's server and isn't kept.
- **Email addresses.** Asking for a free reading uses yours once, to send a code. The server then keeps keyed hashes: of the address, with a date, for 30 days; of your internet address, for that day; and of the chart, for 7 days.
- **Text shown on the page.** Readings pasted in, or written by an AI, are untrusted. Any way to run a script through one is serious.

Please test on your own copy when you can, and don't use up the free readings or try to reach other people's data.

If a chart is wrong but nobody is at risk, use the [wrong chart form](https://github.com/momentmaker/yuhd/issues/new?template=wrong-chart.yml). If only your own real birth details show the problem, the private form above works for that too.
