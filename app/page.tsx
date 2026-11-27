import { sections, site, type Link, type Section } from '@/content/sections';
import MapJourneyLoader from './components/MapJourneyLoader';

function Links({ links }: { links: Link[] }) {
  return (
    <div className="links">
      {links.map((link) => (
        <a key={link.label} href={link.href}>
          {link.label}
        </a>
      ))}
    </div>
  );
}

function SectionBody({ section }: { section: Section }) {
  switch (section.kind) {
    case 'about':
      return section.paragraphs.map((text, i) => <p key={i}>{text}</p>);
    case 'stack':
      return (
        <dl>
          {section.groups.map((group) => (
            <div key={group.name} style={{ display: 'contents' }}>
              <dt className="label">{group.name}</dt>
              <dd>{group.items.join(', ')}</dd>
            </div>
          ))}
        </dl>
      );
    case 'project':
      return (
        <>
          <p>{section.summary}</p>
          <p>{section.story}</p>
          <Links links={section.links} />
        </>
      );
    case 'hobbies':
      return (
        <>
          <p>{section.intro}</p>
          <div className="photos">
            {section.photos.map((photo, i) =>
              photo.src ? (
                <img key={i} src={photo.src} alt={photo.alt} loading="lazy" />
              ) : (
                <div key={i}>{photo.alt}</div>
              ),
            )}
          </div>
        </>
      );
    case 'list':
      return (
        <>
          {section.intro && <p>{section.intro}</p>}
          <ul className="entries">
            {section.entries.map((entry, i) => (
              <li key={i}>
                <strong>{entry.title}</strong>
                <span>{entry.detail}</span>
                <span className="label">{entry.when}</span>
              </li>
            ))}
          </ul>
        </>
      );
    case 'contact':
      return (
        <>
          <p>{section.intro}</p>
          <Links links={section.links} />
        </>
      );
  }
}

export default function Page() {
  const stops = sections.map((s) => ({ id: s.id, name: s.stop, prefab: s.prefab }));

  return (
    <div id="journey">
      <div id="stage">
        <header id="hud">
          <div>
            <div className="label">{site.tagline}</div>
            <h1>{site.name}</h1>
            <div className="label" id="seed" />
          </div>
          <div id="controls" />
        </header>

        <main id="content">
          {sections.map((section) => (
            <section key={section.id} id={section.id}>
              <div className="label">{section.label}</div>
              <h2>{section.title}</h2>
              <SectionBody section={section} />
            </section>
          ))}
        </main>

        <MapJourneyLoader stops={stops} cubeModel={site.cubeModel} />
      </div>
    </div>
  );
}
