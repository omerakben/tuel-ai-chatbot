"use client";

import React from "react";

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

export function MarkdownRenderer({ content, className = "" }: MarkdownRendererProps) {
  // Simple markdown to HTML conversion for common patterns
  const renderMarkdown = (text: string): React.ReactNode => {
    // Split text into parts to handle links and formatting
    const parts: React.ReactNode[] = [];
    let lastIndex = 0;

    // Pattern to match markdown links [text](url)
    const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;

    let match;
    while ((match = linkRegex.exec(text)) !== null) {
      // Add text before the link
      if (match.index > lastIndex) {
        parts.push(
          <span key={`text-${lastIndex}`}>{formatText(text.slice(lastIndex, match.index))}</span>,
        );
      }

      // Add the link
      const [fullMatch, linkText, url] = match;
      parts.push(
        <a
          key={`link-${match.index}`}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-1 underline-offset-2 transition-colors duration-200 hover:decoration-2"
        >
          {linkText}
        </a>,
      );

      lastIndex = match.index + fullMatch.length;
    }

    // Add remaining text
    if (lastIndex < text.length) {
      parts.push(<span key={`text-${lastIndex}`}>{formatText(text.slice(lastIndex))}</span>);
    }

    return parts.length > 0 ? parts : formatText(text);
  };

  // Format text with basic markdown support
  const formatText = (text: string): React.ReactNode => {
    // Handle line breaks
    const lines = text.split("\n");

    return lines.map((line, lineIndex) => {
      let formattedLine: React.ReactNode = line;

      // Handle bold text **text** or __text__
      formattedLine = processInlineFormatting(
        formattedLine,
        /\*\*([^*]+)\*\*|__([^_]+)__/g,
        (match, content) => (
          <strong key={`bold-${match.index}`} className="font-bold">
            {content}
          </strong>
        ),
      );

      // Handle italic text *text* or _text_
      formattedLine = processInlineFormatting(
        formattedLine,
        /(?<!\*)\*([^*]+)\*(?!\*)|(?<!_)_([^_]+)_(?!_)/g,
        (match, content) => (
          <em key={`italic-${match.index}`} className="italic">
            {content}
          </em>
        ),
      );

      // Handle inline code `code`
      formattedLine = processInlineFormatting(formattedLine, /`([^`]+)`/g, (match, content) => (
        <code
          key={`code-${match.index}`}
          className="bg-black/10 px-1.5 py-0.5 rounded text-sm font-mono"
        >
          {content}
        </code>
      ));

      return (
        <React.Fragment key={`line-${lineIndex}`}>
          {lineIndex > 0 && <br />}
          {formattedLine}
        </React.Fragment>
      );
    });
  };

  // Process inline formatting with proper React node handling
  const processInlineFormatting = (
    content: React.ReactNode,
    regex: RegExp,
    formatter: (match: RegExpExecArray, content: string) => React.ReactNode,
  ): React.ReactNode => {
    if (typeof content !== "string") return content;

    const parts: React.ReactNode[] = [];
    let lastIndex = 0;
    let match;

    regex.lastIndex = 0; // Reset regex

    while ((match = regex.exec(content)) !== null) {
      // Add text before the match
      if (match.index > lastIndex) {
        parts.push(content.slice(lastIndex, match.index));
      }

      // Add the formatted content
      const matchedContent = match[1] || match[2]; // Handle multiple capture groups
      if (matchedContent) {
        parts.push(formatter(match, matchedContent));
      }

      lastIndex = match.index + match[0].length;
    }

    // Add remaining text
    if (lastIndex < content.length) {
      parts.push(content.slice(lastIndex));
    }

    return parts.length > 0 ? parts : content;
  };

  return <div className={className}>{renderMarkdown(content)}</div>;
}
