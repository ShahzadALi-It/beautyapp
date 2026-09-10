import React from 'react';
import { AuthenticateWithRedirectCallback, SignIn, SignUp } from '@clerk/react';

interface Props {
  mode: 'login' | 'register' | 'forgot-password';
  onNavigate: (path: string) => void;
}

const getRedirectPath = () => {
  const saved = localStorage.getItem('redirect_after_auth');
  return saved || '/account';
};

/**
 * Clerk owns password reset, email verification, Google OAuth, session
 * cookies, and the OAuth callback. Keeping these flows in one provider
 * prevents client-side OTP/password-reset shortcuts from creating accounts.
 */
export const AuthPages: React.FC<Props> = ({ mode }) => {
  const redirectPath = getRedirectPath();
  const wrapperClass = 'min-h-screen bg-[#FAF8F5] py-12 flex items-center justify-center px-4';

  return (
    <div className={wrapperClass}>
      {mode === 'register' ? (
        <SignUp
          routing="path"
          path="/sign-up"
          signInUrl="/sign-in"
          forceRedirectUrl={redirectPath}
          fallbackRedirectUrl={redirectPath}
        />
      ) : (
        <SignIn
          routing="path"
          path="/sign-in"
          signUpUrl="/sign-up"
          forceRedirectUrl={redirectPath}
          fallbackRedirectUrl={redirectPath}
        />
      )}
    </div>
  );
};

export const AuthCallback: React.FC = () => (
  <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center">
    <AuthenticateWithRedirectCallback />
  </div>
);