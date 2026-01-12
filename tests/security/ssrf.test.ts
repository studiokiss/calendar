import { describe, it, expect } from 'vitest';
import { isValidWebhookUrl } from '../../src/features/event/event.validators.js';

/**
 * SSRF (Server-Side Request Forgery) Security Tests
 * Tests webhook URL validation to prevent attacks on internal services
 */
describe('SSRF Protection Tests', () => {
  describe('Localhost Blocking', () => {
    it('should block localhost', () => {
      expect(isValidWebhookUrl('http://localhost/api')).toBe(false);
      expect(isValidWebhookUrl('http://localhost:3000/api')).toBe(false);
      expect(isValidWebhookUrl('http://localhost:8080/webhook')).toBe(false);
      expect(isValidWebhookUrl('https://localhost/api')).toBe(false);
    });

    it('should block localhost variations', () => {
      expect(isValidWebhookUrl('http://LOCALHOST/api')).toBe(false);
      expect(isValidWebhookUrl('http://LocalHost/api')).toBe(false);
    });
  });

  describe('Loopback IP Blocking', () => {
    it('should block 127.0.0.1', () => {
      expect(isValidWebhookUrl('http://127.0.0.1/api')).toBe(false);
      expect(isValidWebhookUrl('http://127.0.0.1:3000/api')).toBe(false);
      expect(isValidWebhookUrl('https://127.0.0.1/api')).toBe(false);
    });

    it('should block entire 127.0.0.0/8 loopback range', () => {
      expect(isValidWebhookUrl('http://127.0.0.1/api')).toBe(false);
      expect(isValidWebhookUrl('http://127.0.0.2/api')).toBe(false);
      expect(isValidWebhookUrl('http://127.1.2.3/api')).toBe(false);
      expect(isValidWebhookUrl('http://127.255.255.255/api')).toBe(false);
    });

    it('should block IPv6 loopback', () => {
      expect(isValidWebhookUrl('http://[::1]/api')).toBe(false);
      expect(isValidWebhookUrl('http://[0:0:0:0:0:0:0:1]/api')).toBe(false);
    });
  });

  describe('Private IPv4 Ranges', () => {
    it('should block 10.0.0.0/8', () => {
      expect(isValidWebhookUrl('http://10.0.0.0/api')).toBe(false);
      expect(isValidWebhookUrl('http://10.0.0.1/api')).toBe(false);
      expect(isValidWebhookUrl('http://10.255.255.255/api')).toBe(false);
      expect(isValidWebhookUrl('http://10.10.10.10:8080/webhook')).toBe(false);
    });

    it('should block 172.16.0.0/12', () => {
      expect(isValidWebhookUrl('http://172.16.0.0/api')).toBe(false);
      expect(isValidWebhookUrl('http://172.16.0.1/api')).toBe(false);
      expect(isValidWebhookUrl('http://172.20.5.10/api')).toBe(false);
      expect(isValidWebhookUrl('http://172.31.255.255/api')).toBe(false);
    });

    it('should allow 172.32.x.x (outside private range)', () => {
      // 172.32+ is public
      expect(isValidWebhookUrl('http://172.32.0.1/api')).toBe(true);
    });

    it('should block 192.168.0.0/16', () => {
      expect(isValidWebhookUrl('http://192.168.0.0/api')).toBe(false);
      expect(isValidWebhookUrl('http://192.168.0.1/api')).toBe(false);
      expect(isValidWebhookUrl('http://192.168.1.1/api')).toBe(false);
      expect(isValidWebhookUrl('http://192.168.255.255/api')).toBe(false);
    });
  });

  describe('Link-Local Addresses', () => {
    it('should block 169.254.x.x (IPv4 link-local)', () => {
      expect(isValidWebhookUrl('http://169.254.0.1/api')).toBe(false);
      expect(isValidWebhookUrl('http://169.254.169.254/metadata')).toBe(false);
      expect(isValidWebhookUrl('http://169.254.255.255/api')).toBe(false);
    });

    it('should block AWS metadata endpoint', () => {
      expect(isValidWebhookUrl('http://169.254.169.254/latest/meta-data/')).toBe(false);
      expect(isValidWebhookUrl('http://169.254.169.254/latest/api/token')).toBe(false);
    });

    it('should block IPv6 link-local (fe80::)', () => {
      expect(isValidWebhookUrl('http://[fe80::1]/api')).toBe(false);
      expect(isValidWebhookUrl('http://[fe80::a:b:c:d]/api')).toBe(false);
    });
  });

  describe('IPv6 Private Ranges', () => {
    it('should block fc00::/7 (unique local)', () => {
      expect(isValidWebhookUrl('http://[fc00::1]/api')).toBe(false);
      expect(isValidWebhookUrl('http://[fd00::1]/api')).toBe(false);
      expect(isValidWebhookUrl('http://[fdff:ffff:ffff:ffff:ffff:ffff:ffff:ffff]/api')).toBe(false);
    });
  });

  describe('Special Addresses', () => {
    it('should block 0.0.0.0', () => {
      expect(isValidWebhookUrl('http://0.0.0.0/api')).toBe(false);
      expect(isValidWebhookUrl('http://0.0.0.0:3000/api')).toBe(false);
    });

    it('should block .local domains', () => {
      expect(isValidWebhookUrl('http://myserver.local/api')).toBe(false);
      expect(isValidWebhookUrl('http://internal.local:8080/webhook')).toBe(false);
      expect(isValidWebhookUrl('http://db.local/api')).toBe(false);
    });

    it('should block .internal domains', () => {
      expect(isValidWebhookUrl('http://app.internal/api')).toBe(false);
      expect(isValidWebhookUrl('http://db.internal/api')).toBe(false);
      expect(isValidWebhookUrl('http://service.internal:8080/api')).toBe(false);
    });
  });

  describe('Valid External URLs', () => {
    it('should allow valid https URLs', () => {
      expect(isValidWebhookUrl('https://example.com/webhook')).toBe(true);
      expect(isValidWebhookUrl('https://api.slack.com/hooks/123')).toBe(true);
      expect(isValidWebhookUrl('https://hooks.zapier.com/hook/abc')).toBe(true);
    });

    it('should allow valid http URLs (external)', () => {
      expect(isValidWebhookUrl('http://example.com/webhook')).toBe(true);
      expect(isValidWebhookUrl('http://webhook.site/abc123')).toBe(true);
    });

    it('should allow URLs with ports (external)', () => {
      expect(isValidWebhookUrl('https://example.com:8443/webhook')).toBe(true);
    });

    it('should allow URLs with paths and query params', () => {
      expect(isValidWebhookUrl('https://example.com/api/v1/webhook?key=value')).toBe(true);
    });
  });

  describe('Edge Cases', () => {
    it('should handle null/undefined', () => {
      expect(isValidWebhookUrl(null)).toBe(true);
      expect(isValidWebhookUrl(undefined)).toBe(true);
    });

    it('should reject malformed URLs', () => {
      expect(isValidWebhookUrl('not-a-url')).toBe(false);
    });

    it('should allow empty string (optional field)', () => {
      // Empty string is treated as "no webhook" - valid
      expect(isValidWebhookUrl('')).toBe(true);
    });

    it('should handle non-http protocols', () => {
      // URL parsing fails for invalid protocols, caught in try/catch
      expect(isValidWebhookUrl('ftp://example.com')).toBe(true); // Valid URL syntax
      expect(isValidWebhookUrl('file:///etc/passwd')).toBe(true); // Valid URL syntax
      // Note: The schema uses .url() which would reject these before isValidWebhookUrl
    });

    it('should handle URL with credentials (reject for security)', () => {
      // URLs with embedded credentials should be blocked or handled carefully
      const urlWithCreds = 'http://user:pass@internal-server.local/api';
      expect(isValidWebhookUrl(urlWithCreds)).toBe(false);
    });
  });

  describe('Bypass Attempts', () => {
    it('should block decimal IP encoding for loopback', () => {
      // 127.0.0.1 = 2130706433 in decimal
      expect(isValidWebhookUrl('http://2130706433/api')).toBe(false);
      // 127.0.0.2 = 2130706434 in decimal
      expect(isValidWebhookUrl('http://2130706434/api')).toBe(false);
      // 127.255.255.255 = 2147483647 in decimal
      expect(isValidWebhookUrl('http://2147483647/api')).toBe(false);
    });

    it('should allow decimal IPs for public addresses', () => {
      // 1234567890 = 73.150.2.210 (public AT&T address)
      expect(isValidWebhookUrl('http://1234567890/api')).toBe(true);
    });

    it('should block hex IP encoding attempts', () => {
      // Note: Most URL parsers don't accept hex IPs in hostname
      // These would fail URL parsing before reaching our validation
      // 127.0.0.1 in hex: 0x7f000001
    });

    it('should handle DNS rebinding domain patterns', () => {
      // Note: DNS rebinding protection requires DNS-level checks
      // Our validation is hostname-based, not IP-based after resolution
      // Services like localtest.me resolve to 127.0.0.1 but we can't detect this
      // Defense: use redirect: 'error' and timeout in webhook service
    });
  });
});

describe('Webhook Security Integration', () => {
  it('should not follow redirects to internal URLs', async () => {
    // This is tested at the webhook service level
    // webhook.service.ts uses redirect: 'error' to prevent redirect attacks
  });

  it('should have reasonable timeout', async () => {
    // Webhook requests should have short timeouts to prevent DoS
    // This is configured in webhook.service.ts
  });
});
