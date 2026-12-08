/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { portfolioData } from '../data/portfolioData';
import { ExternalLink, Mic } from 'lucide-react';

export const TalksSection: React.FC = () => {
  const { talks } = portfolioData;
  if (talks.length === 0) return null;

  return (
    <section id="talks" className="py-16 md:py-24 border-b border-slate-200/60 dark:border-slate-800/60">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="mb-12">
          <span className="text-xs font-semibold text-teal-600 dark:text-teal-400 uppercase tracking-widest">
            Community
          </span>
          <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 dark:text-white mt-1">
            Talks
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6">
          {talks.map((talk) => (
            <article
              key={`${talk.event}-${talk.year}`}
              className="grid grid-cols-1 md:grid-cols-2 rounded-2xl overflow-hidden bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 shadow-sm"
            >
              <img
                src={talk.image}
                alt={talk.imageAlt}
                loading="lazy"
                width={1200}
                height={800}
                className="w-full h-full object-cover aspect-[3/2]"
              />
              <div className="p-6 flex flex-col justify-center">
                <div className="flex items-center gap-2 text-xs font-semibold text-teal-600 dark:text-teal-400">
                  <Mic className="w-4 h-4" />
                  <span>{talk.year} · {talk.location} · {talk.stage}</span>
                </div>
                <h3 className="font-display font-bold text-xl text-slate-900 dark:text-white mt-2">
                  {talk.event}
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                  {talk.description}
                </p>
                <a
                  href={talk.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 mt-4 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:text-teal-600 dark:hover:text-teal-400 self-start"
                >
                  {talk.sourceLabel}
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
