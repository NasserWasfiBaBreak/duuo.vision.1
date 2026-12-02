import { HashRouter as Router, Routes, Route } from 'react-router-dom';
import Landing from './pages/Landing';
import Consent from './pages/Consent';
import Quote from './pages/Quote';
import PhoneScan from './pages/PhoneScan';
import Confirmation from './pages/Confirmation';
import Claim from './pages/Claim';
import Broker from './pages/Broker';
import ThemeToggle from './components/ThemeToggle';
import Summary from './pages/Summary';
import Payment from './pages/Payment';
import Checkout from './pages/Checkout';
import Resume from './pages/Resume';
import Card from './pages/Card';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/consent" element={<Consent />} />
        <Route path="/quote" element={<Quote />} />
        <Route path="/phone-scan/:sessionId/:encodedKey/:kind?" element={<PhoneScan />} />
        <Route path="/summary" element={<Summary />} />
        <Route path="/payment" element={<Payment />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/resume" element={<Resume />} />
        <Route path="/card/:encoded" element={<Card />} />
        <Route path="/confirmation" element={<Confirmation />} />
        <Route path="/claim" element={<Claim />} />
        <Route path="/broker" element={<Broker />} />
      </Routes>
      <ThemeToggle />
    </Router>
  );
}

export default App;
