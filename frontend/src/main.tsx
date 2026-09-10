import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ClerkProvider } from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import App from './App';
import './index.css';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { WishlistProvider } from './context/WishlistContext';
import { QuickViewProvider } from './context/QuickViewContext';

const clerkPublishableKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

if (!clerkPublishableKey) {
  throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY');
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ClerkProvider
      publishableKey={clerkPublishableKey}
      proxyUrl={clerkProxyUrl}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      appearance={{
        theme: shadcn,
        cssLayerName: 'clerk',
        variables: {
          colorPrimary: '#1C3829',
          colorForeground: '#1D2B22',
          colorMutedForeground: '#5E6E64',
          colorDanger: '#B42318',
          colorBackground: '#FFFFFF',
          colorInput: '#FAF8F5',
          colorInputForeground: '#1D2B22',
          colorNeutral: '#DDD5C7',
          fontFamily: '"Inter", sans-serif',
          borderRadius: '0.75rem',
        },
        options: {
          logoPlacement: 'inside',
          logoLinkUrl: '/',
          logoImageUrl: `${window.location.origin}/logo.svg`,
        },
        elements: {
          rootBox: 'w-full flex justify-center',
          cardBox: 'bg-white rounded-2xl w-[440px] max-w-full overflow-hidden',
          card: '!shadow-none !border-0 !bg-transparent !rounded-none',
          footer: '!shadow-none !border-0 !bg-transparent !rounded-none',
          headerTitle: 'text-[#1C3829] font-serif',
          headerSubtitle: 'text-[#5E6E64]',
          socialButtonsBlockButtonText: 'text-[#1D2B22]',
          formFieldLabel: 'text-[#1D2B22]',
          footerActionLink: 'text-[#1C3829]',
          footerActionText: 'text-[#5E6E64]',
          dividerText: 'text-[#5E6E64]',
          formButtonPrimary: 'bg-[#1C3829] hover:bg-[#2A4E3B]',
          formFieldInput: 'bg-[#FAF8F5] border-[#DDD5C7]',
          alertText: 'text-[#B42318]',
          otpCodeFieldInput: 'bg-[#FAF8F5]',
        },
      }}
      localization={{
        signIn: {
          start: {
            title: 'Welcome back to PURELIS',
            subtitle: 'Sign in to access your botanical rituals and orders.',
          },
        },
        signUp: {
          start: {
            title: 'Join the PURELIS ritual',
            subtitle: 'Create an account for faster checkout and order tracking.',
          },
        },
      }}
    >
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <WishlistProvider>
              <QuickViewProvider>
                <App />
              </QuickViewProvider>
            </WishlistProvider>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </ClerkProvider>
  </StrictMode>
);
