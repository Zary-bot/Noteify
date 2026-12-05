'use client';

import React from 'react';

function renderInline(text: string): React.ReactNode[] {
  // Tokenize inline code, bold, italic, and links safely without dangerouslySetInnerHTML
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^)]+\))/g;
  const parts = text.split(pattern);

  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={idx} className="md-inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={idx}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="md-link"
        >
          {linkMatch[1]}
        </a>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function MarkdownView({ content }: { content: string }) {
  if (!content.trim()) return null;
  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length > 0) {
      blocks.push(
        <ul key={`list-${keyPrefix}`} className="md-list">
          {listItems.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ul>
      );
      listItems = [];
    }
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trimEnd();
    const bulletMatch = line.match(/^\s*[-*+]\s+(.*)$/);
    if (bulletMatch) {
      listItems.push(bulletMatch[1]);
      return;
    }

    flushList(String(index));

    if (!line.trim()) return;

    if (line.startsWith('### ')) {
      blocks.push(
        <h5 key={index} className="md-h3">
          {renderInline(line.slice(4))}
        </h5>
      );
      return;
    }
    if (line.startsWith('## ')) {
      blocks.push(
        <h4 key={index} className="md-h2">
          {renderInline(line.slice(3))}
        </h4>
      );
      return;
    }
    if (line.startsWith('# ')) {
      blocks.push(
        <h4 key={index} className="md-h1">
          {renderInline(line.slice(2))}
        </h4>
      );
      return;
    }
    if (line.startsWith('> ')) {
      blocks.push(
        <blockquote key={index} className="md-quote">
          {renderInline(line.slice(2))}
        </blockquote>
      );
      return;
    }

    blocks.push(
      <p key={index} className="md-p">
        {renderInline(line)}
      </p>
    );
  });

  flushList('end');

  return <div className="md-content">{blocks}</div>;
}
