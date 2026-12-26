<p>
  <a href="https://raw.githubusercontent.com/WihedAyadi/WihedAyadi/main/profile/wihed-ayadi.webp?replay=1" title="Watch the knight draw his sword">
    <picture>
      <source media="(prefers-reduced-motion: no-preference)" type="image/webp" srcset="./profile/wihed-ayadi.webp">
      <img src="./profile/wihed-ayadi.jpg" alt="Wihed Ayadi beside a knight under a golden dial. Watch the knight draw his sword." width="100%">
    </picture>
  </a>
</p>

I’m **Wihed Ayadi**, a developer with an engineering degree. I wrote my master’s thesis in industrial engineering.

When I lead a team, I like to ask *“How will we know it works?”* early enough for the answer to change the plan.

### Selected work

**[AeroRAG Benchmark Lab](https://github.com/WihedAyadi/AeroRAG-Benchmark-Lab)** asks a search system 26 questions about technical manuals. I chose four that the manuals can’t answer.

**[BMC-NLP](https://github.com/WihedAyadi/BMC-NLP)** sorts energy research into the nine sections of a Business Model Canvas. When the classifier is unsure, the three closest examples vote.

**[MLOps Agent](https://github.com/WihedAyadi/MLOps-agent)** flags missing tests, undeclared Python dependencies and gaps in Docker setup.

![Celestial Lock, a three-ring puzzle with gems at 8, 3 and 1 o’clock](./profile/celestial-lock.jpg)

**Can you align all three gems at 12 o’clock in five turns?**

The outer ring starts at **8**, the middle at **3** and the inner at **1**. Each turn moves the gem you choose one hour forward and the next gem one hour back. The order is **outer → middle → inner → outer**.

<details>
<summary>Reveal the solution and the maths</summary>

Turn the **outer ring four times**. The gems now sit at **12, 11 and 1**. Turn the **middle ring once** to bring the last two to 12.

Why five? The outer gem needs at least four turns to reach 12. Those four turns leave the inner gem untouched, so you need at least one more.

</details>

[Read the Celestial Lock source code](./docs/orrery.js)
