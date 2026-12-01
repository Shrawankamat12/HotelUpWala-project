import { AlertCircle, RefreshCw } from 'lucide-react';

export default function ErrorState({ message = 'We couldn’t load this just now.', onRetry }) {
  return (
    <div className="error-state" role="alert">
      <span className="error-icon"><AlertCircle size={21} /></span>
      <div>
        <h3>Something went wrong</h3>
        <p>{message}</p>
        {onRetry && <button className="text-button" type="button" onClick={onRetry}><RefreshCw size={14} /> Try again</button>}
      </div>
    </div>
  );
}
