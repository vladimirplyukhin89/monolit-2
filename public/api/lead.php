<?php
declare(strict_types=1);

ini_set('display_errors', '0');
ini_set('log_errors', '1');

require __DIR__ . '/lead-delivery.php';

const LEAD_RATE_LIMIT = 5;
const LEAD_RATE_WINDOW = 600;
const LEAD_SENT_TTL = 86400;
const LEAD_ALLOWED_CHANNELS = ['phone', 'telegram', 'whatsapp', 'max', 'meeting'];

function lead_log(string $message): void
{
    error_log('[lead] ' . $message);
}

/**
 * @param array<string, mixed> $payload
 * @param array<string, string> $headers
 */
function lead_respond(int $status, array $payload, array $headers = []): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=UTF-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    foreach ($headers as $name => $value) {
        header($name . ': ' . $value);
    }
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function lead_fail(int $status, array $headers = []): never
{
    lead_respond($status, ['ok' => false], $headers);
}

function lead_ok(): never
{
    lead_respond(200, ['ok' => true]);
}

function lead_private_dir(): string
{
    return dirname(__DIR__, 2) . '/monolit-leads';
}

/**
 * @return array<string, mixed>
 */
function lead_read_json_file(string $path): array
{
    if (!is_file($path)) {
        return [];
    }

    $raw = file_get_contents($path);
    if ($raw === false || $raw === '') {
        return [];
    }

    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

/**
 * @param array<string, mixed> $data
 */
function lead_write_json_file(string $path, array $data): bool
{
    $encoded = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    if ($encoded === false) {
        return false;
    }

    return file_put_contents($path, $encoded . "\n", LOCK_EX) !== false;
}

function lead_client_ip(): string
{
    $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
    return filter_var($ip, FILTER_VALIDATE_IP) ? $ip : '';
}

function lead_clip(string $value, int $max): string
{
    $trimmed = trim($value);
    if (function_exists('mb_substr')) {
        return mb_substr($trimmed, 0, $max);
    }
    return substr($trimmed, 0, $max);
}

function lead_plain(string $value, int $max): string
{
    $stripped = trim(strip_tags($value));
    $stripped = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $stripped) ?? '';
    return lead_clip($stripped, $max);
}

function lead_normalize_phone(string $phone): ?string
{
    $digits = preg_replace('/\D+/', '', $phone) ?? '';
    if (strlen($digits) === 11 && ($digits[0] === '7' || $digits[0] === '8')) {
        $digits = substr($digits, 1);
    }
    if (strlen($digits) !== 10) {
        return null;
    }
    return '+7' . $digits;
}

function lead_is_uuid_v4(string $value): bool
{
    return (bool) preg_match(
        '/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i',
        $value
    );
}

function lead_origin_from_url(string $url): string
{
    $parts = parse_url($url);
    if (!is_array($parts) || empty($parts['scheme']) || empty($parts['host'])) {
        return '';
    }
    $origin = strtolower($parts['scheme'] . '://' . $parts['host']);
    if (!empty($parts['port'])) {
        $origin .= ':' . $parts['port'];
    }
    return $origin;
}

function lead_request_origin(): string
{
    $origin = trim((string) ($_SERVER['HTTP_ORIGIN'] ?? ''));
    if ($origin !== '') {
        return rtrim($origin, '/');
    }

    $referer = trim((string) ($_SERVER['HTTP_REFERER'] ?? ''));
    if ($referer !== '') {
        return lead_origin_from_url($referer);
    }

    return '';
}

function lead_host_matches(string $captchaHost, string $siteHost): bool
{
    $normalized = strtolower(trim($captchaHost));
    $normalized = preg_replace('/:\d+$/', '', $normalized) ?? $normalized;
    return $normalized !== '' && $normalized === strtolower($siteHost);
}

/**
 * @return array{origin: string, email: string, name: string, host: string}
 */
function lead_load_site(): array
{
    $path = __DIR__ . '/lead-site.json';
    $data = lead_read_json_file($path);
    $origin = rtrim((string) ($data['origin'] ?? ''), '/');
    $email = trim((string) ($data['email'] ?? ''));
    $name = trim((string) ($data['name'] ?? ''));
    $host = strtolower((string) (parse_url($origin, PHP_URL_HOST) ?? ''));

    if ($origin === '' || $email === '' || $name === '' || $host === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        lead_log('site config invalid');
        lead_fail(503);
    }

    return [
        'origin' => $origin,
        'email' => $email,
        'name' => $name,
        'host' => $host,
    ];
}

/**
 * @return array<string, mixed>
 */
function lead_load_private_config(string $privateDir): array
{
    $path = $privateDir . '/config.php';
    if (!is_file($path) || !is_readable($path)) {
        lead_log('private config missing');
        lead_fail(503);
    }

    $config = require $path;
    if (!is_array($config)) {
        lead_log('private config invalid');
        lead_fail(503);
    }

    return $config;
}

function lead_hmac_id(string $ip, string $secret): string
{
    return hash_hmac('sha256', $ip, $secret);
}

/**
 * @param array<string, mixed> $limits
 * @return array<string, mixed>
 */
function lead_cleanup_limits(array $limits, int $now): array
{
    foreach ($limits as $key => $row) {
        if (!is_array($row) || (int) ($row['reset'] ?? 0) <= $now) {
            unset($limits[$key]);
        }
    }
    return $limits;
}

/**
 * @param array<string, mixed> $sent
 * @return array<string, mixed>
 */
function lead_cleanup_sent(array $sent, int $now): array
{
    foreach ($sent as $key => $timestamp) {
        if (!is_int($timestamp) && !is_numeric($timestamp)) {
            unset($sent[$key]);
            continue;
        }
        if ((int) $timestamp <= $now - LEAD_SENT_TTL) {
            unset($sent[$key]);
        }
    }
    return $sent;
}

function lead_with_lock(string $path, callable $callback): mixed
{
    $handle = fopen($path, 'c+');
    if ($handle === false) {
        lead_log('storage lock failed');
        lead_fail(503);
    }

    try {
        if (!flock($handle, LOCK_EX)) {
            lead_log('storage flock failed');
            lead_fail(503);
        }
        return $callback($handle);
    } finally {
        flock($handle, LOCK_UN);
        fclose($handle);
    }
}

/**
 * @return array{ok: bool, retryAfter: int, storageError: bool}
 */
function lead_enforce_rate_limit(string $limitsPath, string $hmacId, int $now): array
{
    return lead_with_lock($limitsPath, static function () use ($limitsPath, $hmacId, $now): array {
        $limits = lead_cleanup_limits(lead_read_json_file($limitsPath), $now);
        $row = is_array($limits[$hmacId] ?? null) ? $limits[$hmacId] : null;
        $count = (int) ($row['count'] ?? 0);
        $reset = (int) ($row['reset'] ?? 0);

        if ($reset <= $now) {
            $count = 0;
            $reset = $now + LEAD_RATE_WINDOW;
        }

        if ($count >= LEAD_RATE_LIMIT) {
            lead_write_json_file($limitsPath, $limits);
            return [
                'ok' => false,
                'retryAfter' => max(1, $reset - $now),
                'storageError' => false,
            ];
        }

        $limits[$hmacId] = [
            'count' => $count + 1,
            'reset' => $reset,
        ];

        if (!lead_write_json_file($limitsPath, $limits)) {
            lead_log('limits write failed');
            return [
                'ok' => false,
                'retryAfter' => 0,
                'storageError' => true,
            ];
        }

        return [
            'ok' => true,
            'retryAfter' => 0,
            'storageError' => false,
        ];
    });
}

function lead_already_sent(string $sentPath, string $leadId, int $now): bool
{
    return (bool) lead_with_lock($sentPath, static function () use ($sentPath, $leadId, $now): bool {
        $sent = lead_cleanup_sent(lead_read_json_file($sentPath), $now);
        lead_write_json_file($sentPath, $sent);
        return array_key_exists($leadId, $sent);
    });
}

function lead_mark_sent(string $sentPath, string $leadId, int $now): bool
{
    return (bool) lead_with_lock($sentPath, static function () use ($sentPath, $leadId, $now): bool {
        $sent = lead_cleanup_sent(lead_read_json_file($sentPath), $now);
        $sent[$leadId] = $now;
        if (!lead_write_json_file($sentPath, $sent)) {
            lead_log('sent write failed');
            return false;
        }
        return true;
    });
}

/**
 * @return array{status: string, host: string}|null
 */
function lead_validate_captcha(string $secret, string $token, string $ip): ?array
{
    if (!function_exists('curl_init')) {
        lead_log('curl missing');
        return null;
    }

    $payload = http_build_query([
        'secret' => $secret,
        'token' => $token,
        'ip' => $ip,
    ], '', '&');

    $curl = curl_init('https://smartcaptcha.cloud.yandex.ru/validate');
    if ($curl === false) {
        lead_log('captcha curl init failed');
        return null;
    }

    curl_setopt_array($curl, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => $payload,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 8,
        CURLOPT_HTTPHEADER => ['Content-Type: application/x-www-form-urlencoded'],
    ]);

    $raw = curl_exec($curl);
    $httpCode = (int) curl_getinfo($curl, CURLINFO_HTTP_CODE);
    $curlError = curl_errno($curl);
    curl_close($curl);

    if ($raw === false || $curlError !== 0 || $httpCode !== 200) {
        lead_log('captcha service unavailable');
        return null;
    }

    $decoded = json_decode((string) $raw, true);
    if (!is_array($decoded)) {
        lead_log('captcha response invalid');
        return null;
    }

    return [
        'status' => (string) ($decoded['status'] ?? ''),
        'host' => (string) ($decoded['host'] ?? ''),
    ];
}

function lead_channel_label(string $channel, string $direction): string
{
    return match ($channel) {
        'telegram' => 'Telegram',
        'whatsapp' => 'WhatsApp',
        'max' => 'Max',
        'meeting' => $direction === 'landscaping' ? 'Выезд на участок' : 'Встреча в офисе',
        default => 'Звонок',
    };
}

function lead_direction_label(string $direction): string
{
    return match ($direction) {
        'landscaping' => 'благоустройство',
        'repair' => 'ремонт',
        default => 'сайт',
    };
}

function lead_infer_direction(string $source, string $page, string $posted): string
{
    if ($posted === 'repair' || $posted === 'landscaping') {
        return $posted;
    }
    if (str_starts_with($source, 'landscaping-') || str_starts_with($page, '/blagoustrojstvo')) {
        return 'landscaping';
    }
    if (
        $source === 'quiz-calculator' ||
        $source === 'portfolio-want-same' ||
        $source === 'consultation-section' ||
        $source === 'remont-service' ||
        str_starts_with($source, 'remont-') ||
        str_starts_with($page, '/remont')
    ) {
        return 'repair';
    }
    return '';
}

if (!function_exists('mb_strlen') || !function_exists('mb_substr')) {
    lead_log('mbstring missing');
    lead_fail(503);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    lead_fail(403);
}

$site = lead_load_site();
$privateDir = lead_private_dir();

if (!is_dir($privateDir) || !is_readable($privateDir) || !is_writable($privateDir)) {
    lead_log('private directory unavailable');
    lead_fail(503);
}

$config = lead_load_private_config($privateDir);
$captchaSecret = trim((string) ($config['captcha_secret'] ?? ''));
if ($captchaSecret === '') {
    lead_log('captcha secret missing');
    lead_fail(503);
}

$requestOrigin = lead_request_origin();
if ($requestOrigin !== $site['origin']) {
    lead_log('origin rejected');
    lead_fail(403);
}

$requestHost = strtolower((string) ($_SERVER['HTTP_HOST'] ?? ''));
$requestHost = preg_replace('/:\d+$/', '', $requestHost) ?? $requestHost;
if ($requestHost !== $site['host']) {
    lead_log('host rejected');
    lead_fail(403);
}

$ip = lead_client_ip();
if ($ip === '') {
    lead_log('client ip missing');
    lead_fail(403);
}

$now = time();
$limitsPath = $privateDir . '/limits.json';
$sentPath = $privateDir . '/sent.json';
$hmacId = lead_hmac_id($ip, $captchaSecret);
$rate = lead_enforce_rate_limit($limitsPath, $hmacId, $now);
if ($rate['storageError']) {
    lead_fail(503);
}
if (!$rate['ok']) {
    lead_fail(429, ['Retry-After' => (string) $rate['retryAfter']]);
}

$honeypot = trim((string) ($_POST['honeypot'] ?? ''));
if ($honeypot !== '') {
    lead_log('honeypot filled');
    lead_fail(403);
}

$leadId = strtolower(trim((string) ($_POST['lead-id'] ?? '')));
if (!lead_is_uuid_v4($leadId)) {
    lead_fail(422);
}

$name = lead_plain((string) ($_POST['name'] ?? ''), 80);
$phone = lead_normalize_phone((string) ($_POST['phone'] ?? ''));
$channel = trim((string) ($_POST['channel'] ?? ''));
$acceptPrivacy = (string) ($_POST['acceptPrivacy'] ?? '');
$acceptPersonalData = (string) ($_POST['acceptPersonalData'] ?? '');
$page = lead_plain((string) ($_POST['page'] ?? ''), 180);
$source = lead_plain((string) ($_POST['source'] ?? ''), 80);

if (
    mb_strlen($name) < 2 ||
    $phone === null ||
    !in_array($channel, LEAD_ALLOWED_CHANNELS, true) ||
    $acceptPrivacy !== 'on' ||
    $acceptPersonalData !== 'on' ||
    $page === '' ||
    !str_starts_with($page, '/') ||
    str_contains($page, '?') ||
    str_contains($page, '#') ||
    $source === ''
) {
    lead_fail(422);
}

$projectComplex = lead_plain((string) ($_POST['projectComplex'] ?? ''), 160);
$projectTitle = lead_plain((string) ($_POST['projectTitle'] ?? ''), 200);
$projectArea = lead_plain((string) ($_POST['projectArea'] ?? ''), 80);
$subject = lead_plain((string) ($_POST['subject'] ?? ''), 160);
$quizService = lead_plain((string) ($_POST['quizService'] ?? ''), 120);
$quizProperty = lead_plain((string) ($_POST['quizProperty'] ?? ''), 120);
$quizArea = lead_plain((string) ($_POST['quizArea'] ?? ''), 40);
$quizPrice = lead_plain((string) ($_POST['quizPrice'] ?? ''), 80);
$acceptNewsletter = (string) ($_POST['acceptNewsletter'] ?? '') === 'on';
$direction = lead_infer_direction(
    $source,
    $page,
    lead_plain((string) ($_POST['direction'] ?? ''), 20)
);

$smartToken = trim((string) ($_POST['smart-token'] ?? ''));
if ($smartToken === '') {
    lead_fail(403);
}

$captcha = lead_validate_captcha($captchaSecret, $smartToken, $ip);
if ($captcha === null) {
    lead_fail(503);
}
if ($captcha['status'] === 'ok' && trim($captcha['host']) === '') {
    lead_log('captcha host empty');
    lead_fail(503);
}
if ($captcha['status'] !== 'ok' || !lead_host_matches($captcha['host'], $site['host'])) {
    lead_log('captcha rejected');
    lead_fail(403);
}

if (lead_already_sent($sentPath, $leadId, $now)) {
    lead_ok();
}

$mailEnabled = (bool) ($config['mail_enabled'] ?? false);
if (!$mailEnabled) {
    lead_log('mail disabled');
    lead_fail(503);
}

$directionLabel = lead_direction_label($direction);
$subjectLine = 'Заявка с сайта МОНОЛИТ · ' . $directionLabel . ' · ' . $source;

$lines = [
    'Новая заявка с сайта ' . $site['name'],
    '',
    'Имя: ' . $name,
    'Телефон: ' . $phone,
    'Канал связи: ' . lead_channel_label($channel, $direction),
    'Направление: ' . $directionLabel,
    'Страница: ' . $page,
    'Источник: ' . $source,
];

if ($subject !== '') {
    $lines[] = 'Тема: ' . $subject;
}
if ($projectComplex !== '') {
    $lines[] = 'Проект: ' . $projectComplex;
}
if ($projectTitle !== '') {
    $lines[] = 'Название: ' . $projectTitle;
}
if ($projectArea !== '') {
    $lines[] = 'Площадь: ' . $projectArea;
}
if ($quizService !== '') {
    $lines[] = 'Услуга квиза: ' . $quizService;
}
if ($quizProperty !== '') {
    $lines[] = 'Тип объекта: ' . $quizProperty;
}
if ($quizArea !== '') {
    $lines[] = 'Площадь квиза: ' . $quizArea;
}
if ($quizPrice !== '') {
    $lines[] = 'Ориентир цены: ' . $quizPrice;
}
if ($acceptNewsletter) {
    $lines[] = 'Согласие на материалы: да';
}

$lines[] = '';
$lines[] = 'Идентификатор заявки: ' . $leadId;

$body = implode("\n", $lines);
$delivered = lead_mail_send($config, $site['email'], $subjectLine, $body);
if (!$delivered) {
    lead_fail(502);
}

if (!lead_mark_sent($sentPath, $leadId, $now)) {
    lead_ok();
}
lead_ok();
