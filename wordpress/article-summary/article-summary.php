<?php
/**
 * Plugin Name: Article Summary
 * Description: Adds an AI article summary widget using the Article Summary API.
 * Version: 1.0.0
 * Author: Article Summary
 */
if (!defined('ABSPATH')) exit;
class Article_Summary_Plugin {
 const OPT='article_summary_api_url';
 function __construct(){add_action('admin_menu',[$this,'menu']);add_action('admin_init',[$this,'settings']);add_shortcode('article_summary',[$this,'shortcode']);}
 function menu(){add_options_page('Article Summary','Article Summary','manage_options','article-summary',[$this,'page']);}
 function settings(){register_setting('article_summary_settings',self::OPT,['sanitize_callback'=>'esc_url_raw']);}
 function page(){if(!current_user_can('manage_options'))return;?>
 <div class="wrap"><h1>Article Summary</h1><form method="post" action="options.php"><?php settings_fields('article_summary_settings');?><label for="as_api">API endpoint</label><p><input id="as_api" class="regular-text" name="<?php echo esc_attr(self::OPT);?>" value="<?php echo esc_attr(get_option(self::OPT,''));?>" placeholder="https://your-domain.com/api/summarize"></p><?php submit_button();?></form><p>Use shortcode <code>[article_summary]</code> on any page.</p></div><?php}
 function shortcode(){$api=get_option(self::OPT,'');if(!$api)return '<p>Article Summary: configure the API endpoint in Settings → Article Summary.</p>';ob_start();?>
 <div class="article-summary-wp" data-api="<?php echo esc_url($api);?>"><label>Article URL</label><input type="url" class="as-url" placeholder="https://example.com/article" style="width:100%;padding:10px"><select class="as-mode"><option value="short">Short</option><option value="medium" selected>Medium</option><option value="detailed">Detailed</option></select><button type="button" class="as-go">Summarise</button><p class="as-status" aria-live="polite"></p><div class="as-result"></div></div>
 <script>(function(){document.querySelectorAll('.article-summary-wp:not([data-ready])').forEach(function(el){el.dataset.ready='1';el.querySelector('.as-go').onclick=async function(){var s=el.querySelector('.as-status'),o=el.querySelector('.as-result'),b=this;b.disabled=true;s.textContent='Summarising…';o.textContent='';try{var r=await fetch(el.dataset.api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:el.querySelector('.as-url').value,mode:el.querySelector('.as-mode').value})});var d=await r.json();if(!r.ok)throw Error(d.error);var h=document.createElement('h3');h.textContent=d.suggested_headline||d.article.title;var p=document.createElement('p');p.textContent=d.summary;var ul=document.createElement('ul');(d.key_points||[]).forEach(function(x){var li=document.createElement('li');li.textContent=x;ul.append(li)});o.append(h,p,ul);s.textContent=''}catch(e){s.textContent=e.message}finally{b.disabled=false}}})})();</script><?php return ob_get_clean();}
}
new Article_Summary_Plugin();
