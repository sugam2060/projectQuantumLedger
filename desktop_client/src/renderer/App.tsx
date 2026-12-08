import { Toaster } from '@/components/ui/sonner';
import { useAppFlow } from '@/hooks/useAppFlow';
import { HomePage } from '@/pages/HomePage';
import { LoadingPage } from '@/pages/LoadingPage';
import { SignInPage } from '@/pages/SignInPage';
import { TerminalActivationPage } from '@/pages/TerminalActivationPage';

export function App() {
  const {
    screen,
    showSignIn,
    showHome,
    showActivation,
    showSignInOrActivation,
  } = useAppFlow();

  return (
    <>
      {screen.name === 'loading' ? <LoadingPage /> : null}
      {screen.name === 'activation' ? (
        <TerminalActivationPage onContinue={showSignIn} />
      ) : null}
      {screen.name === 'sign-in' ? (
        <SignInPage
          terminal={screen.terminal}
          onSignedIn={showHome}
          onNotActivated={showActivation}
        />
      ) : null}
      {screen.name === 'home' ? (
        <HomePage
          session={screen.session}
          onSignedOut={showSignInOrActivation}
        />
      ) : null}
      <Toaster />
    </>
  );
}
