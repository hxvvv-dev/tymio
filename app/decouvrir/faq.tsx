import {getServerI18n} from '@/lib/i18n-server';
import {ArrowDownRight, ArrowUpRight, CalendarDays, Layers3, Plus, Sparkles} from 'lucide-react';
import {getDiscoverFaq} from './faq-content';

const groupIcons = [CalendarDays, Sparkles, Layers3];

export async function DiscoverFaq() {
  const {t, locale} = await getServerI18n();
  const discoverFaq = getDiscoverFaq(locale);
  return (
    <section className="mk-section mk-help" id="questions" aria-labelledby="mk-help-title">
      <div className="mk-help-intro" data-reveal>
        <p className="mk-eyebrow mk-chapter-label"><span className="mk-chapter-number" aria-hidden="true">05</span> {t('Avant de commencer')}</p>
        <h2 id="mk-help-title" data-scroll-title>{t('Questions')}<br/><em>{t('fréquentes.')}</em></h2>
        <p className="mk-help-lead">{t('Vous vous demandez qui peut voir vos rendez-vous ou comment essayer Mio ?', 'Wondering who can see your appointments or how to try Mio?')}</p>
        <nav className="mk-help-nav" aria-label={t("Rubriques des questions fréquentes")}>
          {discoverFaq.map((group, index) => (
            <a href={`#${group.id}`} key={group.id}>
              <span className="mk-help-number" aria-hidden="true">0{index + 1}</span>
              <span>{group.title}</span>
              <ArrowDownRight size={16} aria-hidden="true"/>
            </a>
          ))}
        </nav>
      </div>

      <div className="mk-help-groups">
        {discoverFaq.map((group, index) => {
          const Icon = groupIcons[index];
          return (
            <section key={group.id} id={group.id} className="mk-help-group" aria-labelledby={`${group.id}-title`} data-reveal>
              <header className="mk-help-group-head">
                <span className="mk-help-group-icon"><Icon size={20} aria-hidden="true"/></span>
                <h3 id={`${group.id}-title`}>{group.title}</h3>
              </header>
              {group.items.map(item => (
                <details key={item.question}>
                  <summary>
                    <span>{item.question}</span>
                    <span className="mk-help-toggle"><Plus size={17} aria-hidden="true"/></span>
                  </summary>
                  <div className="mk-help-answer">
                    <p>{item.answer}</p>
                    {'link' in item && item.link && <a href={item.link.href}>{item.link.label}<ArrowUpRight size={15} aria-hidden="true"/></a>}
                  </div>
                </details>
              ))}
            </section>
          );
        })}
      </div>
    </section>
  );
}
