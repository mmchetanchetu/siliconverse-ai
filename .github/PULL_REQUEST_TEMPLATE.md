<!-- SiliconVerse AI — Pull Request Template -->

## What
Briefly describe what this PR changes.

## Why
Explain the motivation for this change. Link to any related issues or tickets.

## How
Describe the approach taken. Include any key design decisions.

## Checklist
- [ ] Tests added/updated for new functionality
- [ ] All existing tests pass (`npm test`)
- [ ] Build passes (`npm run build`)
- [ ] Linting passes (`npm run lint`)
- [ ] Environment variables documented in `.env.example`
- [ ] No secrets hardcoded
- [ ] Input validation added for all user inputs
- [ ] Error handling covers failure cases
- [ ] Security considerations reviewed (XSS, SQL injection, CSRF, auth)
- [ ] Performance considered (pagination, indexing, timeouts)

## Screenshots (if UI changes)
Attach screenshots or screen recordings of the UI changes.

## Deployment Notes
Any special deployment considerations (new env vars, database migrations, etc.).

---
## 🏛️ Constitution Compliance Check

Before merging, confirm the following:

- [ ] This feature strengthens at least one pillar: **Learn, Practice, Measure, Benchmark, Prove, Advance**
- [ ] This feature does NOT optimize primarily for: vanity metrics, addictive engagement, social media behaviors, endless scrolling, meaningless badges, fake certifications, unverified achievements, inflated skill claims, or course completion without competency validation
- [ ] This feature improves engineering competence (not just engagement)
- [ ] Content answers: **"Will this make someone a better engineer?"** (Yes/NA)
- [ ] AI interactions follow the hierarchy: **Mentor → Coach → Teacher → Assistant** (never just "Answer Generator")
- [ ] AI interactions teach reasoning, improve judgment, improve debugging, improve communication, reveal gaps, or accelerate growth
- [ ] This feature strengthens at least one moat: **Skill Assessment Frameworks, Benchmark Datasets, Engineering Simulations, Industry Competency Models, Skill Graph Intelligence, Verified Engineering Reputation, SiliconVerse Skill Score, Performance History, Career Intelligence Models, Engineering Talent Data**
- [ ] No template literals in `className` (`${condition ? 'classA' : 'classB'}``)
- [ ] Custom Tailwind classes use approved palette from `tailwind.config.js` (`bg-tech`, `text-tech`, `sidebar-foreground`, `tech-soft`, `silicon_neutral`, `tech-900`, etc.)
- [ ] Scores/content are NOT fabricated (explainable, transparent, defensible, reproducible)
- [ ] Feature would find value from key industry players: **AMD, NVIDIA, Intel, Apple, Qualcomm, Synopsys, Cadence, Siemens EDA, ARM, TSMC**
- [ ] This feature does NOT weaken any non-negotiable principle: **Skill verification before education, Engineering competence over engagement, Trust over vanity metrics, Verified capability over certificates, Demonstrated ability over time spent learning**

**FAIL FAST:** If majority of answers are NO, reject or redesign the feature.

**Founder's Oath:** We will not optimize for clicks. We will not optimize for vanity. We will not optimize for content consumption. We will optimize for engineering excellence.
