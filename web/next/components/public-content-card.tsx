import Link from 'next/link';
import type { Content } from '@cpat/shared';
import { Badge, Card, CardContent, CardHeader, CardTitle } from './ui';

export function PublicContentCard({ content, linkEnabled = true }: { content: Content; linkEnabled?: boolean }) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary">{content.category}</Badge>
          <Badge variant="outline">{content.type}</Badge>
        </div>
        <CardTitle className="mt-3">
          {linkEnabled ? (
            <Link className="text-foreground no-underline hover:text-primary" href={`/content/${content.slug}`}>
              {content.title}
            </Link>
          ) : (
            <span>{content.title}</span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        <p className="text-sm leading-6 text-muted-foreground">{content.summary}</p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-5 text-xs text-muted-foreground">
          <span>{content.reading_minutes} min read</span>
          <span>Reviewed {content.last_reviewed ?? 'date not listed'}</span>
        </div>
      </CardContent>
    </Card>
  );
}
