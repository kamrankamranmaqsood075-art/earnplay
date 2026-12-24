import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/server/auth';

export const runtime = 'edge';

export default async function AdminHomePage() {
  const admin = await requireAdmin();
  if (!admin) redirect('/login');

  const linkStyle = {
    display: 'block', padding: 18, border: '1px solid #d0d5dd',
    borderRadius: 12, color: '#175cd3', textDecoration: 'none',
    marginBottom: 12, background: '#fff'
  } as const;

  return <main style={{ maxWidth: 850, margin: '28px auto', padding: 20, fontFamily: 'Arial, sans-serif', color: '#182230' }}>
    <h1>EarnPlay Admin Panel</h1>
    <p>Signed in as {admin.email}. Choose an area to manage.</p>
    <Link href="/admin/ad-networks" style={linkStyle}>
      <strong>Third-Party Ad Networks</strong>
      <p style={{ color: '#667085', marginBottom: 0 }}>Manage AdSense, approved Adsterra script URLs and banner units separately from sponsored rewards.</p>
    </Link>
    <Link href="/admin/rewards" style={linkStyle}>
      <strong>Sponsored Rewards & Plans</strong>
      <p style={{ color: '#667085', marginBottom: 0 }}>Manage sponsor pools, verified sponsor receipts, plan prices, duration, view limits, sponsored creatives and placements.</p>
    </Link>
    <Link href="/admin/transactions" style={linkStyle}>
      <strong>Payments & Transactions</strong>
      <p style={{ color: '#667085', marginBottom: 0 }}>Manage payment switches and limits, incoming/outgoing payment accounts, deposits and sponsor-funded withdrawals.</p>
    </Link>
    <p style={{ fontSize: 12, color: '#667085' }}>Real-money features remain disabled until provider approval, legal review, database migrations and security testing are complete.</p>
  </main>;
}
