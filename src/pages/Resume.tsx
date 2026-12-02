import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getResumeRoute, loadSavedQuote } from '../lib/savedQuote';

// The link in the saved-quote reminder lands here and opens the quote where the client left off.
// Without a saved quote on this device, it goes to the home page.
export default function Resume() {
  const navigate = useNavigate();

  useEffect(() => {
    const savedQuote = loadSavedQuote();
    if (!savedQuote) {
      navigate('/', { replace: true });
      return;
    }
    const { path, state } = getResumeRoute(savedQuote);
    navigate(path, { state, replace: true });
  }, [navigate]);

  return null;
}
