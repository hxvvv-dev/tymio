import {getServerI18n} from '@/lib/i18n-server';
import {ArrowDownWideNarrow, AudioLines, CalendarDays, Check, Clock3, Download, FileText, Folder, Mail, Mic, Paperclip, Pencil, Search} from 'lucide-react';
import {MioAvatar} from '@/components/mio-avatar';
import '@/app/offer-pro-scenes.css';

export const proVoiceExample = 'Ajoute une sortie vélo jeudi à 18 heures pendant 45 minutes.';

export async function ProVoiceScene() {
  const {t, locale} = await getServerI18n();
  return (
    <div className="pro-scene pro-scene--voice" aria-hidden="true">
      <div className="pro-scene__header">
        <div className="pro-scene__avatar"><MioAvatar /></div>
        <div><strong>Mio</strong><small>{t('Votre assistant')}</small></div>
        <span className="pro-scene__tag">{t('Dictée en français')}</span>
      </div>
      <div className="pro-scene__voice">
        <span className="pro-scene__icon"><Mic size={19} /></span>
        <div><small>{t('Votre demande')}</small><strong>{locale === 'en' ? `“${t(proVoiceExample)}”` : `« ${proVoiceExample} »`}</strong></div>
        <AudioLines className="pro-scene__wave" size={28} />
      </div>
      <div className="pro-scene__chips">
        <span><CalendarDays size={13} /> {t('Jeudi')}</span>
        <span><Clock3 size={13} /> {t('18 h 00')}</span>
        <span>45 min</span>
      </div>
    </div>
  );
}

export async function ProConfirmScene() {
  const {t} = await getServerI18n();
  return (
    <div className="pro-scene pro-scene--confirm" aria-hidden="true">
      <div className="pro-scene__header">
        <span className="pro-scene__icon"><CalendarDays size={19} /></span>
        <div><strong>{t('Proposition d’événement')}</strong><small>{t('Création')}</small></div>
        <span className="pro-scene__tag">{t('À vérifier')}</span>
      </div>
      <div className="pro-scene__event">
        <small>{t('Jeudi · 18 h 00–18 h 45')}</small>
        <strong>{t('Sortie vélo')}</strong>
        <span>{t('Calendrier personnel')}</span>
      </div>
      <div className="pro-scene__actions">
        <span><Pencil size={14} /> {t('Modifier')}</span>
        <span className="pro-scene__action"><Check size={15} /> {t('Appliquer la proposition')}</span>
      </div>
    </div>
  );
}

export async function ProSortScene() {
  const {t} = await getServerI18n();
  return (
    <div className="pro-scene pro-scene--sort" aria-hidden="true">
      <div className="pro-scene__header">
        <span className="pro-scene__icon"><Mail size={19} /></span>
        <div><strong>{t('E-mail importé')}</strong><small>{t('facture-electricite.eml')}</small></div>
        <span className="pro-scene__tag">.eml</span>
      </div>
      <div className="pro-scene__sort">
        <div className="pro-scene__search"><Search size={15} /> {t('électricité')}</div>
        <div className="pro-scene__sort-label"><ArrowDownWideNarrow size={14} /> {t('Catégorie')}</div>
      </div>
      <div className="pro-scene__documents">
        <div className="pro-scene__category"><Folder size={15} /> {t('Énergie')}</div>
        <div className="pro-scene__file"><FileText size={16} /><strong>{t('Facture d’électricité')}</strong><span>{t('Facture')}</span></div>
        <div className="pro-scene__file"><FileText size={16} /><strong>{t('Échéancier d’électricité')}</strong><span>{t('Échéancier')}</span></div>
      </div>
    </div>
  );
}

export async function ProSelectScene() {
  const {t} = await getServerI18n();
  return (
    <div className="pro-scene pro-scene--select" aria-hidden="true">
      <div className="pro-scene__header">
        <span className="pro-scene__icon"><FileText size={19} /></span>
        <div><strong>{t('Facture d’électricité')}</strong><small>{t('Service facturation')}</small></div>
        <span className="pro-scene__tag">{t('Énergie')}</span>
      </div>
      <div className="pro-scene__message">
        <small>{t('Message importé')}</small>
        <div>{t('Bonjour, vous trouverez votre facture d’électricité en pièce jointe.')}</div>
      </div>
      <div className="pro-scene__attachment">
        <span><Paperclip size={13} /> {t('Pièce jointe')}</span>
        <div className="pro-scene__file"><FileText size={16} /><strong>{t('facture-electricite.pdf')}</strong><Download size={15} /></div>
      </div>
    </div>
  );
}
