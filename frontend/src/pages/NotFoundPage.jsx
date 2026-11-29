import { useNavigate } from 'react-router-dom';
import Button from '../components/common/Button';
import { EmptyState } from '../components/common/Display';
import '../styles/pages.css';

export default function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <div className="page">
      <EmptyState
        icon="search"
        title="페이지를 찾을 수 없어요"
        description="주소가 바뀌었거나 삭제된 페이지입니다."
        action={<Button variant="primary" icon="grid" onClick={() => navigate('/studio')}>Go to Studio</Button>}
      />
    </div>
  );
}
