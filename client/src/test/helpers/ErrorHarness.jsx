import { ErrorState } from '../../components/common/States';
export default function ErrorHarness({ onRetry }) { return <ErrorState message="Cannot reach the server. Check your connection." onRetry={onRetry} />; }
