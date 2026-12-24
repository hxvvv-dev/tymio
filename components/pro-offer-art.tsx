import {getServerI18n} from '@/lib/i18n-server';
import { AudioLines, Check, Eye, FileText, Folder, Mic } from 'lucide-react';
import '@/app/offer-pro-art.css';

const waveform = [22, 40, 28, 66, 45, 84, 61, 100, 70, 42, 63, 34, 53, 28, 16];

function Waveform() {
  return (
    <span className="pro-art-wave">
      {waveform.map((height, index) => <span key={index} style={{ height: `${height}%` }} />)}
    </span>
  );
}

export async function ProFeatureArt({ kind }: { kind: 'voice' | 'sort' | 'select' }) {
  const {t} = await getServerI18n();
  return (
    <div className={`pro-feature-art pro-feature-art--${kind}`} aria-hidden="true">
      {kind === 'voice' && (
        <div className="pro-feature-art__voice">
          <span className="pro-feature-art__icon"><Mic size={23} /></span>
          <div>
            <div className="pro-feature-art__label"><AudioLines size={12} /> {t('Demande vocale')}</div>
            <Waveform />
          </div>
        </div>
      )}
      {kind === 'sort' && (
        <div className="pro-feature-art__sort">
          <div className="pro-feature-art__folder"><Folder size={15} /> {t('Énergie')}</div>
          <div className="pro-feature-art__row"><FileText size={14} /> {t('Facture d’énergie')} <span>PDF</span></div>
          <div className="pro-feature-art__row"><FileText size={14} /> {t('Échéancier')} <span>PDF</span></div>
        </div>
      )}
      {kind === 'select' && (
        <div className="pro-feature-art__select">
          <div className="pro-feature-art__label"><Eye size={13} /> {t('Document à consulter')}</div>
          <div className="pro-feature-art__row pro-feature-art__row--selected"><span className="pro-feature-art__check"><Check size={10} /></span> {t('Contrat de location')}</div>
          <div className="pro-feature-art__row"><FileText size={14} /> {t('Attestation')}</div>
        </div>
      )}
    </div>
  );
}
