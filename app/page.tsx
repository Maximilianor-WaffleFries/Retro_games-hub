"use client";

import { useState, useEffect } from "react";
import { Search, User, Gamepad2, LogOut } from "lucide-react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { User as SupabaseUser } from "@supabase/supabase-js";

// Game data array with names, emojis for icons, and unique background colors
// The 'link' property specifies where the game card should navigate (if any)
const games = [
  { id: 1, name: "Snake", emoji: "🐍", color: "bg-green-500", link: "/snake" },
];

export default function Home() {
  const [searchQuery, setSearchQuery] = useState("");
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setUser(session?.user ?? null);
      setLoading(false);
    };
    checkUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
  };


  // Filter games based on search query
  const filteredGames = games.filter((game) =>
    game.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-900">
      {/* Top Navigation Bar */}
      <nav className="sticky top-0 z-50 bg-slate-800 border-b border-slate-700 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-4">
            {/* Logo */}
            <div className="flex items-center gap-2 flex-shrink-0">
              <Gamepad2 className="h-8 w-8 text-blue-400" />
              <span className="text-xl font-bold text-white tracking-tight">
                GameHub
              </span>
            </div>

            {/* Search Bar - Center */}
            <div className="flex-1 max-w-2xl">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search games..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-700 text-white placeholder-slate-400 rounded-lg pl-10 pr-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-slate-600 transition-all"
                />
              </div>
            </div>

            {/* User Profile / Sign In */}
            <div className="flex-shrink-0">
              {!loading && (
                user ? (
                  <div className="flex items-center gap-3">
                    <Link
                      href="/profile"
                      className="flex items-center gap-2 text-white hover:opacity-80 transition-opacity"
                    >
                      {user.user_metadata?.avatar_url ? (
                        <img src={user.user_metadata.avatar_url} alt="Avatar" className="h-8 w-8 rounded-full" />
                      ) : (
                        <div className="h-8 w-8 rounded-full bg-blue-600 flex items-center justify-center">
                          <User className="h-4 w-4 text-white" />
                        </div>
                      )}
                      <span className="text-sm font-medium hidden sm:block">
                        {user.user_metadata?.name || user.email?.split('@')[0] || 'User'}
                      </span>
                    </Link>
                    <button
                      onClick={handleSignOut}
                      className="flex items-center justify-center h-10 w-10 rounded-full bg-slate-700 hover:bg-red-600 transition-colors focus:outline-none focus:ring-2 focus:ring-red-500"
                      aria-label="Sign out"
                      title="Sign out"
                    >
                      <LogOut className="h-5 w-5 text-slate-300" />
                    </button>
                  </div>
                ) : (
                  <Link
                    href="/login"
                    className="flex items-center justify-center h-10 px-4 rounded-full bg-blue-600 hover:bg-blue-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 text-white font-medium"
                  >
                    Sign In
                  </Link>
                )
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content - Game Grid */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h2 className="text-2xl font-bold text-white mb-6">
          {searchQuery
            ? `Search Results for "${searchQuery}"`
            : "All Games"}
        </h2>

        {/* Responsive Grid: Centered single item or grid for multiple */}
        {filteredGames.length > 0 ? (
          <div className={`grid gap-4 ${filteredGames.length === 1 ? 'place-items-center' : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'}`}>
            {filteredGames.map((game) => {
              const cardContent = (
                <>
                  {/* Game Icon with emoji */}
                  <div
                    className={`w-16 h-16 ${game.color} rounded-2xl flex items-center justify-center text-3xl shadow-lg group-hover:scale-110 transition-transform duration-300`}
                  >
                    {game.emoji}
                  </div>
                  {/* Game Name */}
                  <span className="text-white font-medium text-center text-sm group-hover:text-blue-300 transition-colors">
                    {game.name}
                  </span>
                </>
              );

              // If game has a link, wrap in Link component, otherwise use div
              if (game.link) {
                return (
                  <Link
                    key={game.id}
                    href={game.link}
                    className="group relative bg-slate-800 rounded-xl p-6 flex flex-col items-center justify-center gap-3 cursor-pointer transition-all duration-300 hover:-translate-y-2 hover:shadow-xl hover:shadow-blue-500/20 hover:ring-2 hover:ring-blue-500/50"
                  >
                    {cardContent}
                  </Link>
                );
              }

              return (
                <div
                  key={game.id}
                  className="group relative bg-slate-800 rounded-xl p-6 flex flex-col items-center justify-center gap-3 cursor-pointer transition-all duration-300 hover:-translate-y-2 hover:shadow-xl hover:shadow-blue-500/20 hover:ring-2 hover:ring-blue-500/50"
                >
                  {cardContent}
                </div>
              );
            })}
          </div>
        ) : (
          /* Empty State */
          <div className="flex flex-col items-center justify-center py-20">
            <Gamepad2 className="h-24 w-24 text-slate-600 mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">
              No games found
            </h3>
            <p className="text-slate-400 text-center max-w-md">
              We couldn't find any games matching "{searchQuery}". Try a different search term.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}