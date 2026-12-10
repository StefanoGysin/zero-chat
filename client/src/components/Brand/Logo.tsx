import type { AuthImageState } from '~/components/Auth/image';
import { DEFAULT_APP_TITLE } from '~/utils/documentTitle';
import { useAuthImage } from '~/components/Auth/image';
import { useGetStartupConfig } from '~/data-provider';
import { useLocalize } from '~/hooks';
import { cn } from '~/utils';

/** Served with the app; shown when no logo is configured or the configured one fails to load. */
export const DEFAULT_LOGO = 'assets/logo.svg';

type LogoProps = {
  className?: string;
  /** Overrides the localized alt text; pass `""` where a title beside the logo names it. */
  alt?: string;
  /** No login, usa a assinatura do tema ou acompanha o ícone com o título personalizado. */
  wordmark?: boolean;
};

/**
 * The LibreChat logo, as the deployment configured it (`interface.logo`, or `APP_LOGO_URL` and
 * `APP_LOGO_DARK_URL`). Every place the logo sits renders this, so a new one honors the setting
 * without reading the config itself.
 */
export default function Logo({ className, alt, wordmark = false }: LogoProps) {
  const localize = useLocalize();
  const { data: config } = useGetStartupConfig();
  const boot = typeof window === 'undefined' ? undefined : window.__LIBRECHAT_CONFIG__;
  /* Until `/api/config` answers, the shell's own answer keeps the bundled logo from flashing. */
  const logo =
    config != null ? config.interface?.logo : { url: boot?.logoUrl, darkUrl: boot?.logoDarkUrl };
  const light = useAuthImage(logo?.url);
  const dark = useAuthImage(logo?.darkUrl);
  const title = config?.appTitle?.trim() || DEFAULT_APP_TITLE;
  const signature = wordmark && title === DEFAULT_APP_TITLE;
  const icon = wordmark ? 'assets/icon-192x192.png' : DEFAULT_LOGO;
  const bundled = useAuthImage(signature ? 'assets/zero-chat-claro.webp' : icon);
  const bundledDark = useAuthImage(signature ? 'assets/zero-chat-escuro.webp' : null);
  const label = alt ?? localize('com_ui_logo', { 0: title });
  const [baseId, base] = light.showImage
    ? (['light', light] as const)
    : (['bundled', bundled] as const);
  const night = dark.showImage ? dark : bundledDark;
  const showDark = dark.showImage || (!light.showImage && bundledDark.showImage);
  const image = (id: string, state: AuthImageState, mode?: string) => (
    <img
      key={id}
      src={state.src ?? undefined}
      alt={label}
      className={cn('object-contain', className, mode)}
      onError={state.onError}
    />
  );

  /* Each attempt's id is its key: a failed configured image hands over to the bundled one as a
     new element, so an error on it is reported even when both name the same source. The dark
     image stays in dark mode whatever happens to the light one. */
  return (
    <>
      {base.showImage &&
        image(
          baseId,
          base,
          cn(showDark && 'dark:hidden', wordmark && (light.showImage || !signature) && 'max-h-10'),
        )}
      {wordmark && (!base.showImage || (!signature && baseId === 'bundled')) && (
        <span
          role={base.showImage ? undefined : 'img'}
          aria-hidden={base.showImage || undefined}
          aria-label={base.showImage ? undefined : label}
          className={cn(
            'text-text-primary max-w-full truncate text-lg font-semibold tracking-tight select-none',
            base.showImage && 'ms-2',
            showDark && 'dark:hidden',
          )}
        >
          {title}
        </span>
      )}
      {showDark &&
        image(
          dark.showImage ? 'dark' : 'signature-dark',
          night,
          cn('hidden dark:block', wordmark && dark.showImage && 'max-h-10'),
        )}
    </>
  );
}
