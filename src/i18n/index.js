import { useContext } from 'react';
import { LocaleContext } from '../context/LocaleContext.js';

export { LocaleContext };
export { LocaleProvider } from './LocaleProvider.jsx';

export const useLocale = () => useContext(LocaleContext);
export const useMechanicFormatter = () => {
  const { formatMechanic } = useLocale();
  return formatMechanic;
};
