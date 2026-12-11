import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Eye,
  Globe,
  Users,
  BookOpen,
  RefreshCw,
  Search,
  ExternalLink,
  Activity,
  TrendingUp,
  AlertCircle,
  Clock
} from 'lucide-react';
import { SiteAnalyticsData } from '../services/supabaseBlogService';

interface SimpleBlogItem {
  slug: string;
  title: string;
  category: string;
}

interface AdminAnalyticsTabProps {
  blogs: SimpleBlogItem[];
  analytics: SiteAnalyticsData | null;
  isLoading: boolean;
  error: string;
  onRefresh: () => void;
}

function getIstDateKey(daysAgo: number): string {
  const target = new Date(Date.now() - daysAgo * 86400000 + 5.5 * 3600 * 1000);
  return target.toISOString().slice(0, 10);
}

function formatShortDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[m - 1]} ${d}`;
}

export const AdminAnalyticsTab: React.FC<AdminAnalyticsTabProps> = ({
  blogs,
  analytics,
  isLoading,
  error,
  onRefresh,
}) => {
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30>(14);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [blogFilter, setBlogFilter] = useState<'all' | 'viewed' | 'unviewed'>('all');
  const [blogSearch, setBlogSearch] = useState('');

  const data = analytics || {
    totalSiteOpens: 0,
    totalPageViews: 0,
    totalBlogViews: 0,
    uniqueVisitors: 0,
    blogViews: {},
    pageViews: {},
    daily: {},
    recentEvents: [],
    updatedAt: null,
  };

  // Merge known blogs with tracked views + any orphaned slugs tracked in KV
  const blogStats = useMemo(() => {
    const knownSlugs = new Set<string>();
    const merged = blogs.map((b) => {
      knownSlugs.add(b.slug);
      return {
        slug: b.slug,
        title: b.title,
        category: b.category,
        views: data.blogViews?.[b.slug] || 0,
      };
    });

    for (const [slug, views] of Object.entries(data.blogViews || {})) {
      if (!knownSlugs.has(slug)) {
        merged.push({
          slug,
          title: slug.replace(/-/g, ' '),
          category: 'Dynamic Post',
          views: views || 0,
        });
      }
    }

    return merged.sort((a, b) => b.views - a.views);
  }, [blogs, data.blogViews]);

  const viewedCount = useMemo(() => blogStats.filter((b) => b.views > 0).length, [blogStats]);
  const unviewedCount = useMemo(() => blogStats.filter((b) => b.views === 0).length, [blogStats]);
  const maxBlogViews = useMemo(() => Math.max(1, ...blogStats.map((b) => b.views)), [blogStats]);

  const filteredBlogs = useMemo(() => {
    const q = blogSearch.toLowerCase().trim();
    return blogStats.filter((b) => {
      if (blogFilter === 'viewed' && b.views === 0) return false;
      if (blogFilter === 'unviewed' && b.views > 0) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        b.slug.toLowerCase().includes(q)
      );
    });
  }, [blogStats, blogFilter, blogSearch]);

  // Daily series for SVG chart
  const dailySeries = useMemo(() => {
    const items = [];
    for (let i = rangeDays - 1; i >= 0; i--) {
      const dateKey = getIstDateKey(i);
      const day = data.daily?.[dateKey] || {
        siteOpens: 0,
        pageViews: 0,
        blogViews: 0,
        uniqueVisitors: 0,
      };
      items.push({
        dateKey,
        label: formatShortDate(dateKey),
        siteOpens: day.siteOpens || 0,
        pageViews: day.pageViews || 0,
        blogViews: day.blogViews || 0,
        uniqueVisitors: day.uniqueVisitors || 0,
      });
    }
    return items;
  }, [data.daily, rangeDays]);

  const chartMaxY = useMemo(() => {
    const maxVal = Math.max(
      4,
      ...dailySeries.map((d) => Math.max(d.siteOpens, d.blogViews, d.pageViews))
    );
    return Math.ceil(maxVal * 1.2);
  }, [dailySeries]);

  const topPages = useMemo(() => {
    return Object.entries(data.pageViews || {})
      .map(([path, views]) => ({ path, views }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 10);
  }, [data.pageViews]);

  const maxPageViews = useMemo(() => Math.max(1, ...topPages.map((p) => p.views)), [topPages]);

  const activeDay = hoveredIdx !== null ? dailySeries[hoveredIdx] : dailySeries[dailySeries.length - 1];

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#0E1326] border border-white/10 rounded-2xl p-5">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-pink-400" />
            Website Traffic & Blog View Analytics
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Live visitor counts, website opens, and per-blog reads (admin pages excluded).
            {data.updatedAt && (
              <span className="ml-2 text-slate-500">
                • Last updated: {new Date(data.updatedAt).toLocaleString()}
              </span>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-semibold text-slate-200 flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${isLoading ? 'animate-spin' : ''}`} />
          {isLoading ? 'Refreshing...' : 'Refresh Stats'}
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 4 Top KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0E1326] border border-white/10 rounded-2xl p-5 shadow-xl">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Website Opens
            </span>
            <div className="w-9 h-9 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
              <Globe className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-white">
            {data.totalSiteOpens.toLocaleString()}
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Total visitor sessions that opened the site
          </p>
        </div>

        <div className="bg-[#0E1326] border border-white/10 rounded-2xl p-5 shadow-xl">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Unique Visitors
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-white">
            {data.uniqueVisitors.toLocaleString()}
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Distinct browsers / devices tracked
          </p>
        </div>

        <div className="bg-[#0E1326] border border-white/10 rounded-2xl p-5 shadow-xl">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Total Blog Reads
            </span>
            <div className="w-9 h-9 rounded-xl bg-pink-500/10 border border-pink-500/20 flex items-center justify-center text-pink-400">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-white">
            {data.totalBlogViews.toLocaleString()}
          </div>
          <p className="text-xs text-emerald-400 font-medium mt-1">
            {viewedCount} viewed • {unviewedCount} with 0 views
          </p>
        </div>

        <div className="bg-[#0E1326] border border-white/10 rounded-2xl p-5 shadow-xl">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Total Page Views
            </span>
            <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
              <Eye className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-white">
            {data.totalPageViews.toLocaleString()}
          </div>
          <p className="text-xs text-slate-400 mt-1">
            All public page navigations combined
          </p>
        </div>
      </div>

      {/* Daily Traffic & Blog Views Graph */}
      <div className="bg-[#0E1326] border border-white/10 rounded-2xl p-6 shadow-xl space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-400" />
              Daily Website Opens vs. Blog Views Trend
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Hover over any day bar to inspect exact visitor & blog read counts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-4 text-xs text-slate-300 mr-2">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#60A5FA]" /> Website Opens
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#DB2777]" /> Blog Views
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400/80" /> Page Views
              </span>
            </div>

            <div className="inline-flex bg-[#090C19] border border-white/10 rounded-xl p-1">
              {([7, 14, 30] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => {
                    setRangeDays(days);
                    setHoveredIdx(null);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    rangeDays === days
                      ? 'bg-pink-500 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {days}D
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Highlighted Day Stats Strip */}
        {activeDay && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-3.5 bg-[#090C19] border border-white/10 rounded-xl text-xs">
            <div>
              <span className="text-slate-400 block">Selected Date (IST)</span>
              <span className="text-white font-bold">{activeDay.dateKey}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Website Opens</span>
              <span className="text-[#60A5FA] font-bold">{activeDay.siteOpens}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Unique Visitors</span>
              <span className="text-emerald-400 font-bold">{activeDay.uniqueVisitors}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Blog Views</span>
              <span className="text-[#DB2777] font-bold">{activeDay.blogViews}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Page Views</span>
              <span className="text-indigo-300 font-bold">{activeDay.pageViews}</span>
            </div>
          </div>
        )}

        {/* Responsive SVG Chart */}
        <div className="w-full overflow-x-auto pb-2">
          <div className="min-w-[560px]">
            <svg
              viewBox="0 0 820 250"
              className="w-full h-60 overflow-visible select-none"
              role="img"
              aria-label="Daily website opens and blog views chart"
            >
              {/* Horizontal Gridlines */}
              {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                const y = 210 - ratio * 180;
                const val = Math.round(chartMaxY * ratio);
                return (
                  <g key={idx}>
                    <line
                      x1={42}
                      x2={805}
                      y1={y}
                      y2={y}
                      stroke="rgba(255,255,255,0.07)"
                      strokeDasharray={ratio === 0 ? undefined : '4 4'}
                    />
                    <text
                      x={34}
                      y={y + 4}
                      textAnchor="end"
                      fill="#94a3b8"
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* Bars per Day */}
              {dailySeries.map((day, idx) => {
                const plotWidth = 755;
                const slotW = plotWidth / dailySeries.length;
                const xStart = 48 + idx * slotW;
                const barW = Math.max(4, Math.min(12, slotW * 0.24));
                const groupCenter = xStart + slotW / 2;

                const hPage = (day.pageViews / chartMaxY) * 180;
                const hOpen = (day.siteOpens / chartMaxY) * 180;
                const hBlog = (day.blogViews / chartMaxY) * 180;

                const isHovered = hoveredIdx === idx;
                const showLabel =
                  rangeDays <= 14 || idx % 3 === 0 || idx === dailySeries.length - 1;

                return (
                  <g
                    key={day.dateKey}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer"
                  >
                    {/* Hover Highlight Column */}
                    <rect
                      x={xStart + 2}
                      y={24}
                      width={Math.max(slotW - 4, 8)}
                      height={186}
                      rx={6}
                      fill={isHovered ? 'rgba(255,255,255,0.05)' : 'transparent'}
                    />

                    {/* Website Opens Bar */}
                    <rect
                      x={groupCenter - barW * 1.6}
                      y={210 - Math.max(hOpen, day.siteOpens > 0 ? 3 : 1)}
                      width={barW}
                      height={Math.max(hOpen, day.siteOpens > 0 ? 3 : 1)}
                      rx={3}
                      fill={day.siteOpens > 0 ? '#60A5FA' : 'rgba(96,165,250,0.2)'}
                    />

                    {/* Blog Views Bar */}
                    <rect
                      x={groupCenter - barW * 0.45}
                      y={210 - Math.max(hBlog, day.blogViews > 0 ? 3 : 1)}
                      width={barW}
                      height={Math.max(hBlog, day.blogViews > 0 ? 3 : 1)}
                      rx={3}
                      fill={day.blogViews > 0 ? '#DB2777' : 'rgba(219,39,119,0.2)'}
                    />

                    {/* Total Page Views Bar */}
                    <rect
                      x={groupCenter + barW * 0.7}
                      y={210 - Math.max(hPage, day.pageViews > 0 ? 3 : 1)}
                      width={barW}
                      height={Math.max(hPage, day.pageViews > 0 ? 3 : 1)}
                      rx={3}
                      fill={day.pageViews > 0 ? '#34D399' : 'rgba(52,211,153,0.18)'}
                    />

                    {/* X-axis Date Label */}
                    {showLabel && (
                      <text
                        x={groupCenter}
                        y={230}
                        textAnchor="middle"
                        fill={isHovered ? '#ffffff' : '#94a3b8'}
                        fontSize="10"
                        fontWeight={isHovered ? 'bold' : 'normal'}
                      >
                        {day.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </div>

      {/* Per-Blog View Count & Unviewed Blogs */}
      <div className="bg-[#0E1326] border border-white/10 rounded-2xl p-6 shadow-xl space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-pink-400" />
              Per-Blog View Counts ({blogStats.length} Articles)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              See exactly how many times each blog was viewed, and which articles still have 0 views.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setBlogFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                blogFilter === 'all'
                  ? 'bg-white/15 border-white/30 text-white'
                  : 'bg-[#090C19] border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              All ({blogStats.length})
            </button>
            <button
              type="button"
              onClick={() => setBlogFilter('viewed')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                blogFilter === 'viewed'
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                  : 'bg-[#090C19] border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              Viewed ({viewedCount})
            </button>
            <button
              type="button"
              onClick={() => setBlogFilter('unviewed')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                blogFilter === 'unviewed'
                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                  : 'bg-[#090C19] border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              0 Views ({unviewedCount})
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={blogSearch}
            onChange={(e) => setBlogSearch(e.target.value)}
            placeholder="Search blog title, category, or slug..."
            className="w-full pl-10 pr-4 py-2.5 bg-[#090C19] border border-white/10 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-pink-500"
          />
        </div>

        <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
          {filteredBlogs.length === 0 ? (
            <div className="text-center py-8 text-sm text-slate-400">
              No blogs match this filter.
            </div>
          ) : (
            filteredBlogs.map((blog, idx) => {
              const barPct = blog.views > 0 ? Math.max(6, Math.round((blog.views / maxBlogViews) * 100)) : 0;
              return (
                <div
                  key={blog.slug}
                  className="p-3.5 rounded-xl bg-[#090C19] border border-white/5 hover:border-white/15 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-slate-500 shrink-0">
                        #{idx + 1}
                      </span>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-white/5 text-slate-300 shrink-0">
                        {blog.category}
                      </span>
                      <Link
                        to={`/blog/${blog.slug}`}
                        target="_blank"
                        className="text-sm font-semibold text-white hover:text-pink-400 transition-colors truncate flex items-center gap-1"
                      >
                        <span className="truncate">{blog.title}</span>
                        <ExternalLink className="w-3 h-3 shrink-0 opacity-60" />
                      </Link>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-white/5 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#60A5FA] to-[#DB2777] transition-all duration-500"
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end shrink-0">
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-mono font-bold border ${
                        blog.views > 0
                          ? 'bg-pink-500/15 border-pink-500/30 text-pink-300'
                          : 'bg-white/5 border-white/10 text-slate-400'
                      }`}
                    >
                      {blog.views} {blog.views === 1 ? 'view' : 'views'}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Bottom 2-Column Breakdown: Top Pages & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Pages */}
        <div className="bg-[#0E1326] border border-white/10 rounded-2xl p-6 shadow-xl space-y-4">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Globe className="w-4 h-4 text-blue-400" />
            Top Visited Pages
          </h3>

          {topPages.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              No page views recorded yet. Once visitors browse the site, route counts appear here.
            </p>
          ) : (
            <div className="space-y-3">
              {topPages.map((p) => {
                const pct = Math.max(5, Math.round((p.views / maxPageViews) * 100));
                return (
                  <div key={p.path} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-slate-200 truncate max-w-[75%]">{p.path}</span>
                      <span className="font-mono font-bold text-[#60A5FA]">{p.views} views</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-white/5 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Activity Feed */}
        <div className="bg-[#0E1326] border border-white/10 rounded-2xl p-6 shadow-xl space-y-4">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-400" />
            Recent Live Visitor Activity
          </h3>

          {!data.recentEvents || data.recentEvents.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              Waiting for visitor activity. Open any public page or blog post to record events.
            </p>
          ) : (
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {data.recentEvents.slice(0, 15).map((ev, idx) => (
                <div
                  key={`${ev.ts}-${idx}`}
                  className="p-2.5 rounded-xl bg-[#090C19] border border-white/5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`px-2 py-0.5 rounded font-bold text-[10px] uppercase shrink-0 ${
                        ev.type === 'blog_view'
                          ? 'bg-pink-500/15 text-pink-300 border border-pink-500/20'
                          : ev.type === 'site_open'
                          ? 'bg-blue-500/15 text-blue-300 border border-blue-500/20'
                          : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/20'
                      }`}
                    >
                      {ev.type === 'blog_view'
                        ? 'Blog Read'
                        : ev.type === 'site_open'
                        ? 'Site Open'
                        : 'Page View'}
                    </span>
                    <span className="font-mono text-slate-200 truncate">{ev.path}</span>
                  </div>
                  <span className="text-[11px] text-slate-500 shrink-0 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(ev.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminAnalyticsTab;
