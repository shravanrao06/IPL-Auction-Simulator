import { Routes, Route, Navigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import AuthForm from '../components/common/AuthForm.jsx';
import Dashboard from '../pages/Dashboard.jsx';
import NewAuction from '../pages/NewAuction.jsx';
import Players from '../pages/Players.jsx';
import PlayerProfile from '../pages/PlayerProfile.jsx';
import AuctionRoom from '../pages/AuctionRoom.jsx';
import Squad from '../pages/Squad.jsx';
import Admin from '../pages/Admin.jsx';
import Match from '../pages/Match.jsx';
import Manage from '../pages/Manage.jsx';
import Home from '../pages/Home.jsx';

function Private({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="p-8">Loading</p>;
  if (!user) return <Navigate to="/login" replace />;
  return (
    <>
      <nav className="mx-auto flex max-w-2xl gap-6 px-6 pt-4 text-paddle">
        <Link to="/dashboard">Dashboard</Link>
        <Link to="/players">Players</Link>
        {user.role === 'admin' && <Link to="/admin">Admin</Link>}
      </nav>
      {children}
    </>
  );
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<AuthForm key="login" mode="login" />} />
      <Route path="/register" element={<AuthForm key="register" mode="register" />} />
      <Route path="/dashboard" element={<Private><Dashboard /></Private>} />
      <Route path="/auctions/new" element={<Private><NewAuction /></Private>} />
      <Route path="/auctions/:id" element={<Private><AuctionRoom /></Private>} />
      <Route path="/auctions/:id/squad" element={<Private><Squad /></Private>} />
      <Route path="/admin" element={<Private><Admin /></Private>} />
      <Route path="/auctions/:id/match" element={<Private><Match /></Private>} />
      <Route path="/auctions/:id/team" element={<Private><Manage /></Private>} />
      <Route path="/players" element={<Private><Players /></Private>} />
      <Route path="/players/:id" element={<Private><PlayerProfile /></Private>} />
      <Route path="/status" element={<Home />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
