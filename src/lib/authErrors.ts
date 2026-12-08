export interface ParsedFirebaseAuthError {
  code: string;
  isCancelled: boolean;
  userMessage: string;
}

function extractFirebaseAuthCode(error: unknown): string {
  if (!error || typeof error !== 'object') {
    const raw = String(error || '');
    const match = raw.match(/\((auth\/[a-z0-9-]+)\)/i);
    return match ? match[1].toLowerCase() : '';
  }

  const errObj = error as { code?: unknown; message?: unknown };
  if (typeof errObj.code === 'string' && errObj.code.trim()) {
    return errObj.code.trim().toLowerCase();
  }

  if (typeof errObj.message === 'string') {
    const match = errObj.message.match(/\((auth\/[a-z0-9-]+)\)/i);
    if (match) return match[1].toLowerCase();
  }

  return '';
}

export function parseFirebaseAuthError(error: unknown): ParsedFirebaseAuthError {
  const code = extractFirebaseAuthCode(error);

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return {
      code,
      isCancelled: true,
      userMessage:
        'La fenêtre de connexion Google a été fermée avant la validation. Cliquez à nouveau pour vous connecter.',
    };
  }

  if (code === 'auth/popup-blocked') {
    return {
      code,
      isCancelled: false,
      userMessage:
        'La fenêtre popup Google a été bloquée par votre navigateur. Autorisez les fenêtres contextuelles puis réessayez.',
    };
  }

  if (code === 'auth/unauthorized-domain') {
    return {
      code,
      isCancelled: false,
      userMessage:
        "Ce domaine n'est pas autorisé dans Firebase Authentication (Authorized domains).",
    };
  }

  if (code === 'auth/network-request-failed') {
    return {
      code,
      isCancelled: false,
      userMessage:
        'Erreur réseau pendant la connexion Google. Vérifiez votre connexion Internet.',
    };
  }

  if (code === 'auth/user-disabled') {
    return {
      code,
      isCancelled: false,
      userMessage: 'Ce compte Google est désactivé.',
    };
  }

  return {
    code,
    isCancelled: false,
    userMessage: 'Connexion Google impossible pour le moment. Veuillez réessayer.',
  };
}
