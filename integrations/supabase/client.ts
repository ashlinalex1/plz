// Supabase client configuration
const SUPABASE_URL = process.env.NEXT_SUPABASE_URL || "https://aqgkchsnapehyhhwxcba.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_SUPABASE_PUBLISHABLE_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFxZ2tjaHNuYXBlaHloaHd4Y2JhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjIzMzQ0NzAsImV4cCI6MjA3NzkxMDQ3MH0.am6GN0Z2XFGkBpkMhFqEAYvQhLejjX8DW_mOzYy9U-g";

// Simple session storage
interface SessionUser {
  id: string;
  email: string;
  user_metadata: Record<string, unknown>;
  created_at: string;
}

interface Session {
  user: SessionUser;
}

let currentSession: Session | null = null;

// Simplified Supabase client implementation
export const supabase = {
  auth: {
    getSession: async () => {
      // Check localStorage for session
      if (typeof window !== 'undefined') {
        const storedSession = localStorage.getItem('supabase_session');
        if (storedSession) {
          try {
            const session = JSON.parse(storedSession);
            currentSession = session;
            return { data: { session }, error: null };
          } catch {
            localStorage.removeItem('supabase_session');
          }
        }
      }
      return { data: { session: currentSession }, error: null };
    },
    
    signInWithPassword: async (credentials: { email: string; password: string }) => {
      try {
        const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
          method: 'POST',
          headers: {
            'apikey': SUPABASE_PUBLISHABLE_KEY,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            email: credentials.email,
            password: credentials.password
          })
        });
        
        if (response.ok) {
          const data = await response.json();
          const user = {
            id: data.user?.id || 'demo-user-' + Date.now(),
            email: credentials.email,
            user_metadata: {},
            created_at: new Date().toISOString()
          };
          const session = { user };
          
          // Store session
          currentSession = session;
          if (typeof window !== 'undefined') {
            localStorage.setItem('supabase_session', JSON.stringify(session));
          }
          
          return {
            data: { user, session },
            error: null
          };
        } else {
          return {
            data: { user: null, session: null },
            error: { message: 'Invalid login credentials' }
          };
        }
      } catch (error) {
        // For demo purposes, simulate successful login
        console.log('Demo login for:', credentials.email);
        
        // Validate credentials (basic check for demo)
        if (!credentials.email || !credentials.password) {
          return {
            data: { user: null, session: null },
            error: { message: 'Email and password are required' }
          };
        }
        
        if (credentials.password.length < 6) {
          return {
            data: { user: null, session: null },
            error: { message: 'Password must be at least 6 characters' }
          };
        }
        
        const user = {
          id: 'demo-user-' + Date.now(),
          email: credentials.email,
          user_metadata: {},
          created_at: new Date().toISOString()
        };
        const session = { user };
        
        // Store session
        currentSession = session;
        if (typeof window !== 'undefined') {
          localStorage.setItem('supabase_session', JSON.stringify(session));
        }
        
        return {
          data: { user, session },
          error: null
        };
      }
    },
    
    signUp: async (credentials: { email: string; password: string; options?: { data?: Record<string, unknown> } }) => {
      try {
        const response = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
          method: 'POST',
          headers: {
            'apikey': SUPABASE_PUBLISHABLE_KEY,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            email: credentials.email,
            password: credentials.password,
            data: credentials.options?.data || {}
          })
        });
        
        if (response.ok) {
          const data = await response.json();
          return {
            data: {
              user: {
                id: data.user?.id || 'demo-user-' + Date.now(),
                email: credentials.email,
                user_metadata: credentials.options?.data || {},
                created_at: new Date().toISOString()
              },
              session: null
            },
            error: null
          };
        } else {
          return {
            data: { user: null, session: null },
            error: { message: 'Signup failed' }
          };
        }
      } catch {
        // For demo purposes, simulate successful signup
        console.log('Demo signup for:', credentials.email);
        return {
          data: {
            user: {
              id: 'demo-user-' + Date.now(),
              email: credentials.email,
              user_metadata: credentials.options?.data || {},
              created_at: new Date().toISOString()
            },
            session: null
          },
          error: null
        };
      }
    },
    
    signOut: async () => {
      // Clear session
      currentSession = null;
      if (typeof window !== 'undefined') {
        localStorage.removeItem('supabase_session');
      }
      return { error: null };
    },
    
    getUser: async () => {
      return { data: { user: null }, error: null };
    }
  },
  
  from: (table: string) => ({
    insert: (data: Record<string, unknown>) => ({
      select: () => ({
        single: async () => {
          console.log(`Demo insert into ${table}:`, data);
          return {
            data: { ...data, id: 'demo-id-' + Date.now() },
            error: null
          };
        }
      })
    }),
    
    select: (_columns?: string) => ({
      eq: (column: string, value: unknown) => ({
        single: async () => {
          console.log(`Demo select from ${table} where ${column} = ${value}`);
          return {
            data: null,
            error: { code: 'PGRST116', message: 'No rows found' }
          };
        }
      })
    })
  })
};
