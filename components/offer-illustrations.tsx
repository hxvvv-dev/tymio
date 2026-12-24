import {Bike, Clapperboard, PackageOpen} from 'lucide-react';
import {getServerI18n} from '@/lib/i18n-server';
import {MioAvatar} from './mio-avatar';
import {OfferLandscape} from './offer-landscape';

type Variant = 'pro' | 'business';

// Put each film in public/media and set its URL here, e.g. '/media/tymio-pro.mp4'.
const films: Record<Variant, string | null> = {
  pro: null,
  business: null,
};

export async function OfferIllustration({variant}: {variant: Variant}) {
  const {t} = await getServerI18n();
  const business = variant === 'business';
  return <figure className="offer-postcard" aria-hidden="true">
    <OfferLandscape business={business}/>
    <div className="offer-caption">
      <span>{business ? <PackageOpen/> : <Bike/>}</span>
      <div>
        <strong>{business ? t('Atelier Horizon') : t('Sortie vélo')}</strong>
        <small>{business ? t('Boîtes kraft · 6 en stock', 'Kraft boxes · 6 in stock') : t('Jeudi · 18 h 00–18 h 45')}</small>
      </div>
      <b>{business ? t('Stock bas') : t('À vérifier')}</b>
    </div>
  </figure>;
}

export async function OfferFilm({variant, name}: {variant: Variant; name: string}) {
  const {t} = await getServerI18n();
  const src = films[variant];
  const business = variant === 'business';
  const heading = business ? t('Gérer votre activité', 'Manage your business') : t('Organiser votre journée', 'Organize your day');
  return <section id="video" className="offer-film offer-bound" aria-labelledby="film-title">
    <div className="offer-film-copy" data-offer-reveal>
      <p className="offer-kicker"><Clapperboard size={17}/> {t('Guide vidéo', 'Video guide')}</p>
      <h2 id="film-title">{heading} <em>{t('avec', 'with')} {name}.</em></h2>
      <p>{business
        ? t('Du suivi des stocks aux accès de votre équipe, découvrez les outils de gestion et les conseils de Mio.', 'Explore inventory, team permissions and guidance from Mio.')
        : t('Découvrez la dictée avec Mio, la validation des rendez-vous et le classement des documents.', 'Explore voice requests with Mio, appointment approval and document sorting.')}</p>
    </div>
    <div className="offer-screen" data-offer-reveal>
      {src ? <video controls playsInline preload="metadata" src={src} aria-labelledby="film-title">
        <a href={src}>{t('Ouvrir la vidéo', 'Open video')}</a>
      </video> : <div className="offer-cover">
        <div><strong>{name}</strong><span>{t('Vidéo à venir', 'Video coming soon')}</span></div>
        <div className="offer-cover-art" aria-hidden="true">
          <div className="offer-sound">{[8,14,24,16,30,44,22,12,24,36,53,31,16,28,44,58,27,19,14,8].map((h,i)=><i key={i} style={{height:h+'%', animationDelay:i*35+'ms'}}/>)}</div>
          <MioAvatar/>
        </div>
      </div>}
    </div>
  </section>;
}
