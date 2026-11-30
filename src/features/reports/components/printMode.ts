import { createContext, useContext } from 'react';

/** true cuando la vista se dibuja para el PDF: sin animaciones, enlaces ni controles. */
export const PrintModeContext = createContext(false);

export function usePrintMode(): boolean {
  return useContext(PrintModeContext);
}
