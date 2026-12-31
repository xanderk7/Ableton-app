import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
import { ProtectedRoute } from './components/ProtectedRoute'
import { NavBar } from './components/NavBar'
import { Login } from './pages/Login'
import { Register } from './pages/Register'
import { ResetPassword } from './pages/ResetPassword'
import { Profile } from './pages/Profile'
import { Upload } from './pages/Upload'
import { Library } from './pages/Library'
import { VideoGenerator } from './pages/VideoGenerator'
import { SharedBeat } from './pages/SharedBeat'

export default function App() {
  return (
    <HashRouter>
      <AuthProvider>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <div style={{ flex: 1 }}>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/share/:beatId" element={<SharedBeat />} />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <Profile />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/upload"
                element={
                  <ProtectedRoute>
                    <Upload />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/library"
                element={
                  <ProtectedRoute>
                    <Library />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/video"
                element={
                  <ProtectedRoute>
                    <VideoGenerator />
                  </ProtectedRoute>
                }
              />
              <Route path="/" element={<Navigate to="/library" replace />} />
              <Route path="*" element={<Navigate to="/library" replace />} />
            </Routes>
          </div>
          <NavBar />
        </div>
      </AuthProvider>
    </HashRouter>
  )
}
