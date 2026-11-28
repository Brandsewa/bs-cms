<?php

declare(strict_types=1);

namespace BsCms\Http\Middleware;

use BsCms\Kernel\Environment;
use BsCms\Security\RateLimiter;
use Nyholm\Psr7\Response;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\MiddlewareInterface;
use Psr\Http\Server\RequestHandlerInterface;

/**
 * Enforces HTTPS in production; redirects plain HTTP requests to HTTPS with 301.
 */
final class HttpsEnforcerMiddleware implements MiddlewareInterface
{
    private Environment $env;
    private ?RateLimiter $rateLimiter;
    private ?string $canonicalOrigin;

    public function __construct(Environment $env, ?RateLimiter $rateLimiter = null, ?string $canonicalOrigin = null)
    {
        $this->env = $env;
        $this->rateLimiter = $rateLimiter;
        $this->canonicalOrigin = $canonicalOrigin !== null && $canonicalOrigin !== '' ? rtrim($canonicalOrigin, '/') : null;
    }

    public function process(ServerRequestInterface $request, RequestHandlerInterface $handler): ResponseInterface
    {
        $uri = $request->getUri();
        $host = $uri->getHost();

        // Localhost / dev bypass
        if ($host === 'localhost' || $host === '127.0.0.1' || !$this->env->isProduction()) {
            return $handler->handle($request);
        }

        $scheme = $uri->getScheme();
        $serverParams = $request->getServerParams();
        $remoteAddr = (string) ($serverParams['REMOTE_ADDR'] ?? '');
        $trustedForwardedHttps = $this->rateLimiter !== null
            && $remoteAddr !== ''
            && $this->rateLimiter->isTrustedProxy($remoteAddr)
            && strtolower($request->getHeaderLine('X-Forwarded-Proto')) === 'https';

        $isHttps = $scheme === 'https'
            || $trustedForwardedHttps
            || (($serverParams['HTTPS'] ?? '') === 'on');

        if (!$isHttps) {
            if ($this->canonicalOrigin !== null) {
                $path = $uri->getPath();
                $query = $uri->getQuery();
                $secureUri = $this->canonicalOrigin . ($path === '' ? '/' : $path) . ($query !== '' ? '?' . $query : '');
            } else {
                $secureUri = (string) $uri->withScheme('https')->withPort(null);
            }
            return (new Response(301))
                ->withHeader('Location', $secureUri)
                ->withHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
        }

        $response = $handler->handle($request);
        return $response->withHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
}
