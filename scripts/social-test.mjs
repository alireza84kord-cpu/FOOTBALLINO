import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const [html,js,css,sql]=await Promise.all([
 readFile(new URL('../social.html',import.meta.url),'utf8'),
 readFile(new URL('../social-live.js',import.meta.url),'utf8'),
 readFile(new URL('../social.css',import.meta.url),'utf8'),
 readFile(new URL('../supabase/migrations/20261225235500_footballino_social_feed_follows_comments.sql',import.meta.url),'utf8')
]);
for(const id of ['postBody','publishPost','socialFeed','refreshFeed']) assert.match(html,new RegExp('id="'+id+'"'));
for(const table of ['social_posts','social_comments','social_follows']) assert.ok(js.includes(table)&&sql.includes('public.'+table),table+' must be wired to the database');
assert.match(js,/escape|esc\s*=/i);
assert.match(sql,/enable row level security/);
assert.match(sql,/social_posts_insert_owner/);
assert.match(sql,/social_comments_insert_owner/);
assert.match(sql,/social_follows_insert_owner/);
assert.match(css,/social-bottom-nav/);
assert.match(html,/href="league.html"/);
assert.match(html,/href="alliance.html"/);
console.log('Footballino social module checks passed.');
