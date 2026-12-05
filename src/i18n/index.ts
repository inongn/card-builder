import { useContext } from 'react';
import { LocaleContext } from './LocaleContext';

export { LocaleContext };
export { LocaleProvider } from './LocaleProvider';

export const useLocale = () => useContext(LocaleContext);
export const useMechanicFormatter = () => {
  const { formatMechanic } = useLocale();
  return formatMechanic;
};
