import UiIcon from "../../components/personal/UiIcon";
import { factorySkills } from "./factory-skills.mjs";
import s from "./FactoryCase.module.css";

const core = factorySkills.filter(({ plugin }) => plugin === "factory");
const modules = factorySkills.filter(({ plugin }) => plugin !== "factory");

function SkillList({ label, skills, open }) {
  return (
    <details className={s.skillList} open={open}>
      <summary>
        <span>{label}</span>
        <span>{skills.length}</span>
        <UiIcon name="chevronDown" />
      </summary>
      <ul>
        {skills.map(({ plugin, name, href, description }) => (
          <li key={href}>
            <a href={href} target="_blank" rel="noopener noreferrer">
              <code>
                /{plugin}:{name}
              </code>
              <UiIcon />
              <span>{description}</span>
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}

export default function FactorySkills() {
  return (
    <aside
      className={s.skills}
      id="factory-skills"
      aria-labelledby="skills-heading"
      tabIndex={-1}
    >
      <h2 id="skills-heading">Factory skills</h2>
      <p>
        I split the workflow into Claude Code skills. Open any command to read
        the instructions I wrote for the agent.
      </p>
      <SkillList label="Core workflow" skills={core} open />
      <SkillList label="Design, release and bugs" skills={modules} />
    </aside>
  );
}
