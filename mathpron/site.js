let loaded, initialised;
let data, ipaConversion = {};
let ipaType = 'broad';
let activeItem, activeReferences, needIpaSelector, activeInitial;
let langLong = 'zh';
try { if (localStorage.getItem('mathpron.language') === 'en') langLong = 'en'; } catch (_) {}
let langShort = langLong;
let setTimeoutHide, explainerShowing, searchTimer;
let firedEvents = [];
const hashes = {}, allEntries = [], stats = {}, idx = [];
const diacriticsMap = {}, diacriticsRegex = /[\u0300-\u036F]/g, diacriticsAtStartRegex = /^[\u0300-\u036F]*/;


// do not change this line!
const cdnPrefix = '.';

// from https://stackoverflow.com/q/990904
const diacriticsRemovalMap = [{'base':'a','letters':'ⱥ'},{'base':'aa','letters':'ꜳ'},{'base':'ae','letters':'æ'},{'base':'ao','letters':'ꜵ'},{'base':'au','letters':'ꜷ'},{'base':'av','letters':'ꜹꜻ'},{'base':'ay','letters':'ꜽ'},{'base':'b','letters':'ƀƃɓ'},{'base':'c','letters':'ƈȼ'},{'base':'d','letters':'đƌɖɗꝺ'},{'base':'e','letters':'ɇ'},{'base':'f','letters':'ƒꝼ'},{'base':'g','letters':'ǥɠꞡᵹ'},{'base':'h','letters':'ħⱨ'},{'base':'hv','letters':'ƕ'},{'base':'i','letters':'ɨı'},{'base':'j','letters':'ɉ'},{'base':'k','letters':'ƙⱪꝁꝃꝅꞣ'},{'base':'l','letters':'łƚɫⱡꝉꞁꝇ'},{'base':'m','letters':'ɱ'},{'base':'n','letters':'ƞɲꞑꞥ'},{'base':'o','letters':'øøꝋꝍɵ'},{'base':'oi','letters':'ƣ'},{'base':'ou','letters':'ȣ'},{'base':'oo','letters':'ꝏ'},{'base':'p','letters':'ƥᵽꝑꝓꝕ'},{'base':'q','letters':'ɋꝗꝙ'},{'base':'r','letters':'ɍɽꝛꞧꞃ'},{'base':'s','letters':'ȿꞩꞅ'},{'base':'ss','letters':'ß'},{'base':'t','letters':'ŧƭʈⱦꞇ'},{'base':'tz','letters':'ꜩ'},{'base':'u','letters':'ʉ'},{'base':'v','letters':'ʋꝟ'},{'base':'vy','letters':'ꝡ'},{'base':'w','letters':'ⱳ'},{'base':'y','letters':'ƴɏỿ'},{'base':'z','letters':'ƶȥɀⱬꝣ'},{'base':"'",'letters':'‘’'}];

function loadDictionaryData() {
    if (loaded) {
        $('#content').html(
            '<div class="content-loading" role="status">' +
            label('正在加载词典数据…', 'Loading dictionary…') +
            '</div>'
        );
    }
    $.getJSON(cdnPrefix + '/data.json')
        .done(function (json) {
            data = json;
            if (loaded && !initialised) initialise();
        })
        .fail(function () {
            if (!loaded) {
                $(showDataLoadError);
            } else {
                showDataLoadError();
            }
        });
}

function showDataLoadError() {
    const $err = $('<div class="content-error" role="alert">').append(
        $('<p>').text(label('词典数据加载失败，请检查网络后重试。', 'Unable to load dictionary data. Please check your connection and try again.')),
        $('<button type="button" class="retry-btn">').text(label('重试', 'Retry')).click(loadDictionaryData)
    );
    $('#content').empty().append($err);
}

loadDictionaryData();

$(function () {
    loaded = true;
    $('#theme-toggle').click(function () {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        const next = isDark ? 'light' : 'dark';
        if (next === 'dark') {
            document.documentElement.setAttribute('data-theme', 'dark');
        } else {
            document.documentElement.removeAttribute('data-theme');
        }
        try { localStorage.setItem('theme', next); } catch (_) {}
    });
    if (data && !initialised) initialise();
});

if (!String.prototype.replaceAll) {
    String.prototype.replaceAll = function (searchValue, replaceValue) {
        if (typeof searchValue === 'string') {
            replaceValue = replaceValue.toString();
            let index = 0;
            let result = this;
            while (true) {
                let i = result.indexOf(searchValue, index);
                if (i === -1) break;
                result = result.substring(0, i) + replaceValue + result.substring(i + searchValue.length);
                index = i + replaceValue.length;
            }
            return result;
        }
        return this;
    };
}

function initialise() {
    if (initialised) return;
    initialised = true;
    $('h1').removeClass('hidden');
    $('.tabs-container .tab').each(function () {
        const initial = $(this).data('header');
        if (data.items[initial]) {
            $(this).removeClass('tab-disabled').prop('disabled', false);
        }
    });

    $('.tabs-container .tab').click(function () {
        location.hash = this.dataset.header;
    });

    $('#ipa-explainer-container').hover(function () {
        clearTimeout(setTimeoutHide);
    }, function () {
        if (!$(document.activeElement).closest('#ipa-explainer-container').length) {
            hideIpaExplainer();
        }
    }).on('focusout', function () {
        setTimeout(() => {
            if (explainerShowing && !$(document.activeElement).closest('#ipa-explainer-container').length) {
                hideIpaExplainer();
            }
        }, 0);
    });

    $('#ipa-explainer .ipa-explainer-close').click(hideIpaExplainer);

    $('#ipa-explainer .ipa-notes-button').click(function () {
        hideIpaExplainer();
        if (window.location.hash !== '#IPA_Notes') {
            window.location.hash = '#IPA_Notes';
        }
    });

    // diacritics map
    for (var i = 0; i < diacriticsRemovalMap.length; i++){
        var letters = diacriticsRemovalMap[i].letters;
        for (var j = 0; j < letters.length ; j++){
            diacriticsMap[letters[j]] = diacriticsRemovalMap[i].base;
        }
    }

    // initialise hashes and index
    $.each(data.items, function (key, value) {
        value.forEach(function (item) {
            let name = item.title.replaceAll('|', '').replaceAll(' ', '_').replace(/[‘’]/g, "'");

            if (item.forms) {
                let entryId = allEntries.push({
                    hash: name,
                    entry: item
                }) - 1, formId = -1;
                item.forms.forEach(form => {
                    formId++;
                    if (!form.type || !form.text || !form.prons) return;
                    if (!form.type.endsWith('name')) return;

                    idx.push({
                        words: toSearchForm(form.text).split(' '),
                        text: form.text,
                        entryId: entryId,
                        formId: formId,
                        extraScore: formId === 0 ? 10 : 5
                    });

                    if (form.alt) {
                        form.alt.forEach(alt => {
                            idx.push({
                                words: toSearchForm(alt).split(' '),
                                text: alt,
                                entryId: entryId,
                                formId: formId,
                                extraScore: formId === 0 ? 8 : 5
                            });
                        });
                    }

                    form.prons.forEach(pron => {
                        let match = pron.match(/\{\{lang\|[a-zA-Z\-]+\|([^{|}]+)(?=(\|[^{|}]*)*\}\})/g);
                        if (!match) match = [];

                        if (pron.includes('{{ruby|')) {
                            let ruby1 = pron.replace(/\{\{ruby\|([^\{\|\}]+)\|([^\{\|\}]+)\}\}/g, '$1');
                            let ruby2 = pron.replace(/\{\{ruby\|([^\{\|\}]+)\|([^\{\|\}]+)\}\}/g, '$2');
                            match = match
                                .concat(ruby1.match(/\{\{lang\|[a-zA-Z\-]+\|([^{|}]+)(?=(\|[^{|}]*)*\}\})/g) || [])
                                .concat(ruby2.match(/\{\{lang\|[a-zA-Z\-]+\|([^{|}]+)(?=(\|[^{|}]*)*\}\})/g) || []);
                        }

                        match.forEach(result => {
                            let lang = result.match(/\|([a-zA-Z\-]+)\|/)[1];
                            result = result.replace(/.+\|/, '');

                            idx.push({
                                words: toSearchForm(result).split(' '),
                                text: result,
                                entryId: entryId,
                                formId: formId,
                                lang: lang,
                                extraScore: /^[^\}]*\|(tran|aprx)/.test(pron) ? 0 : 5
                            });
                        });
                    });
                });
            }
            hashes[name] = {
                initial: key,
                item: item
            };
        });
    });
    stats['entries'] = allEntries.length;

    // build regex from strings stored in data
    $.each(data.ipaConversion, function (key, value) {
        let newValue = {};
        $.each(value, function (key, arr) {
            let newArr = [];
            arr.forEach(function (rep) {
                newArr.push([ new RegExp(rep[0], 'g'), rep[1] ]);
            });
            newValue[key] = newArr;
        });
        ipaConversion[key] = newValue;
    });

    const input = $('#search-input');
    input.on('focus', function () {
        clearTimeout(searchTimer);
        const text = this.value.trim();
        if (text) onSearch(text);
        else closeSearch();
    }).on('input', function () {
        clearTimeout(searchTimer);
        const text = this.value.trim();
        if (!text) {
            closeSearch();
            return;
        }
        searchTimer = setTimeout(() => onSearch(text), 120);
    }).on('keydown', function (event) {
        if (event.originalEvent.isComposing) return;
        if (event.key === 'Enter' && searchTimer) {
            clearTimeout(searchTimer);
            searchTimer = null;
            const text = this.value.trim();
            if (text) onSearch(text);
        }
        const rows = $('#search-list .search-list-item:visible');
        if (!rows.length) return;
        const current = rows.index(rows.filter('.current'));
        if (event.key === 'Enter') {
            rows.eq(Math.max(0, current)).click();
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const index = event.key === 'ArrowDown' ? (current + 1) % rows.length :
                (current <= 0 ? rows.length - 1 : current - 1);
            rows.removeClass('current').attr('aria-selected', 'false');
            const row = rows.eq(index).addClass('current').attr('aria-selected', 'true');
            input.attr('aria-activedescendant', row.attr('id'));
            row[0].scrollIntoView({block:'nearest'});
        }
    });
    $('.clear').click(() => { clearTimeout(searchTimer); input.val('').focus(); closeSearch(); });
    $(document).on('keydown', e => {
        if (e.key === '/' && e.target !== input[0] && !e.metaKey && !e.ctrlKey && !e.altKey) {
            e.preventDefault();
            input.focus().select();
        }
        if (e.key === 'Escape') {
            closeSearch();
            hideIpaExplainer();
            input.blur();
        }
    }).on('pointerdown focusin', e => {
        if (!$(e.target).closest('.search-box-container').length) closeSearch();
    });
    $('#language').click(() => {
        langShort = langLong = langShort === 'zh' ? 'en' : 'zh';
        try { localStorage.setItem('mathpron.language', langShort); } catch (_) {}
        changeLanguage();
    });
    $('#random').click(() => {
        const choices = allEntries.filter(x => x.entry !== activeItem);
        if (!choices.length) return;
        window.location.hash = choices[Math.floor(Math.random() * choices.length)].hash;
    });
    $('#content')
        .on('click', 'button.audio', function () {
            const audio = this.querySelector('audio');
            const stop = playing === audio && !audio.paused;
            stopPlayback();
            if (stop) return;
            playing = audio;
            this.classList.remove('failed');
            this.classList.add('playing');
            audio.onended = () => { if (playing === audio) stopPlayback(); };
            audio.play().catch(() => {
                if (playing !== audio) return;
                stopPlayback();
                this.title = label('音频加载失败，请重试', 'Unable to load audio. Try again.');
                this.classList.add('failed');
            });
        })
        .on('click', '.ref-link', function () {
            const refId = this.dataset.ref;
            const target = refId && document.getElementById(refId);
            if (target) {
                target.scrollIntoView({ behavior: 'smooth', block: 'center' });
                target.classList.remove('ref-highlight');
                void target.offsetWidth;
                target.classList.add('ref-highlight');
            }
        })
        .on('click', 'span.ipa-word', onIpaClick)
        .on('keydown', 'span.ipa-word', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onIpaClick.call(this);
            }
        })
        .on('mouseleave', 'span.ipa-word', function () {
            clearTimeout(setTimeoutHide);
            setTimeoutHide = setTimeout(() => {
                if (!$(document.activeElement).closest('#ipa-explainer-container').length) {
                    hideIpaExplainer();
                }
            }, 500);
        });
    $(window).on('resize', onResize).on('hashchange', onHashChange);
    changeLanguage();
}

let playing;
function stopPlayback() {
    if (!playing) return;
    playing.pause();
    playing.currentTime = 0;
    playing.parentElement.classList.remove('playing');
    playing = null;
}

function closeSearch() {
    clearTimeout(searchTimer);
    searchTimer = null;
    $('#search-list-container').hide();
    $('#search-input').attr('aria-expanded', 'false').removeAttr('aria-activedescendant');
}

function label(zh, en) {
    return langShort === 'zh' ? zh : en;
}

function changeLanguage() {
    $('html').attr({ lang: langShort, 'data-lang': langShort });
    $('[data-zh]').each(function () { $(this).text(this.dataset[langShort]); });
    $('span[data-string-id], button[data-string-id]').each(function () { $(this).html(getString(this.dataset.stringId)); });
    $('#random').attr('title', label('随机词条', 'Random entry'));
    $('#language span').text(label('English', '中文'));
    $('#theme-toggle').attr({
        'aria-label': label('切换深色或浅色主题', 'Toggle color theme'),
        title: label('切换深色 / 浅色模式', 'Toggle light / dark mode')
    });
    $('.ipa-explainer-close').attr('aria-label', label('关闭音标说明', 'Close IPA explanation'));
    $('#summary').text(label('收录 ' + stats.entries + ' 个姓名词条，提供多语种发音与国际音标。',
        'Explore ' + stats.entries + ' entries with audio and IPA transcriptions.'));
    const prompt = label('搜索中文名、外文名或姓氏', 'Search by name or surname');
    $('#search-input').attr({placeholder:prompt, 'aria-label':prompt});
    $('.clear').attr('aria-label', label('清空搜索', 'Clear search'));
    $('.content').toggleClass('content-cjk', langShort === 'zh');
    onHashChange();
}

function onResize() {
    $('#ipa-explainer-container').hide();
}

function toSearchForm(text) {
    // final NFC required to treat japanese kana etc. and their diacritics as a whole
    return text.replace(/[-–·・゠,.，。、]/g, ' ').normalize('NFKD').toLowerCase().replace(diacriticsRegex, '').replace(/[^\u0000-\u007E]/g, a => diacriticsMap[a] || a).replace(/\s+/g, ' ').trim().normalize('NFC');
}

// if text matches input, highlight the matching part of text
function makeHighlights(input, text) {
    let words = toSearchForm(input).split(' '), onlyOneWord = words.length === 1;
    let titleWords = toSearchForm(text).split(' ');
    let matches = words.map(word => backtrackSearch(word, titleWords, 1, onlyOneWord ? 10000 : 1, true));
    let flag = true;
    matches.forEach(match => flag &= match.score >= 0);

    let newText;
    if (flag) {
        // matching, do highlight.
        let hlPattern = toSearchForm(text);
        matches.forEach(match => {
            let i = 0;
            match.hl.forEach(word => {
                for (let j = 0; j < word.length; j++, i++) {
                    if (word[j] === '+') {
                        hlPattern = hlPattern.substr(0, i) + '+' + hlPattern.substr(i + 1);
                    }
                }
                i++;
            });
        });

        i = 0; newText = ''; let originalText = text;
        while (text.length > 0) {
            let unit = text.charAt(0);
            text = text.substr(unit.length);
            let match = text.match(diacriticsAtStartRegex);
            unit += match[0];
            text = text.substr(match[0].length);

            let unitPlain = toSearchForm(unit);
            if (unitPlain === '') {
                if (input.includes(unit)) {
                    newText += '<<' + htmlEncode(unit) + '>>';
                } else {
                    newText += htmlEncode(unit);
                }
                continue;
            }

            while (hlPattern[i] === ' ') i++;
            let hlUnit = hlPattern.substr(i, unitPlain.length);
            i += unitPlain.length;

            if (hlUnit.includes('+')) {
                newText += '<<' + htmlEncode(unit) + '>>'; continue;
            } else if (hlUnit === unitPlain) {
                newText += htmlEncode(unit); continue;
            } else {
                // shouldn't happen
                return htmlEncode(originalText);
            }
        }

        newText = newText.replace(/>><</g, '').replace(/<</g, '<span class="search-item-highlight">').replace(/>>/g, '</span>')
        return newText;
    } else {
        // not matching.
        return htmlEncode(text);
    }
}

function onSearch(text) {
    if (text.length > 100) text = text.substr(0, 100);
    let input = text;
    text = toSearchForm(text);

    let searchResult = search(text);
    let results = searchResult ? searchResult.items : false;
    const $container = $('#search-list-container');
    $('#search-input').attr('aria-expanded','true').removeAttr('aria-activedescendant');
    const $list = $container.find('#search-list').html('');

    if (results && results.length > 0) {
        $container.find('.search-list-no-results').addClass('hidden');

        results.forEach(result => {
            const $item = $('<div class="search-list-item">').data('entry-id', result.entryId);

            let entry = allEntries[result.entryId].entry;
            let header = (entry['alt-title'] ? entry['alt-title'][langLong] ||
                entry['alt-title'][langShort] ||
                entry['alt-title']['en'] ||
                entry.title : entry.title).replace('|', '');
            const $header = $('<div class="search-item-header">').html(makeHighlights(input, header));
            $item.append($header);

            const $subheader = $('<div class="search-item-subheader">').html(
                htmlEncode(getString('form-type-' + entry.forms[result.formId].type)) +
                htmlEncode(result.lang ? ' (' + getString('lang-' + result.lang) + ')' : '') +
                htmlEncode(getString('colon')) +
                (result.lang ? '<span lang="' + result.lang + '">' : '') +
                makeHighlights(input, result.text) +
                (result.lang ? '</span>' : '')
            );
            $item.append($subheader);

            $list.append($item);
        });

        if (searchResult.total > results.length) {
            $list.append(
                $('<div class="search-list-more" role="status">').text(
                    label(
                        '仅显示前 ' + results.length + ' 条（共 ' + searchResult.total + ' 条匹配），请继续输入缩小范围',
                        'Showing top ' + results.length + ' of ' + searchResult.total + ' matches — type more to refine'
                    )
                )
            );
        }
    } else {
        $container.find('.search-list-no-results').removeClass('hidden');
    }

    $container.find('.search-list-item').click(function () {
        let entryId = $(this).data('entry-id');
        let hash = allEntries[entryId] && allEntries[entryId].hash;
        if (!hash) return;

        $('#search-input').val('').blur();
        closeSearch();
        location.hash = hash;
    });
    $list.children('.search-list-item').each(function (i) {
        $(this).attr({role:'option', id:'option-' + i});
    });
    $container.show().scrollTop(0);
}

// text needs to be in search form
function search(text) {
    let words = text.split(' ').filter(word => word !== '');
    let isFirstWord = true, onlyOneWord = words.length === 1;
    let results = [];

    words.forEach(word => {
        (isFirstWord ? idx : results).forEach(item => {
            let score = backtrackSearch(word, item.words, 1, onlyOneWord ? 10000 : 1).score;
            if (score >= 0) {
                if (isFirstWord) {
                    results.push({
                        score: score,
                        extraScore: item.extraScore || 0,
                        words: item.words,
                        text: item.text,
                        entryId: item.entryId,
                        formId: item.formId,
                        lang: item.lang
                    });
                }
            } else {
                if (!isFirstWord) {
                    item.removed = true;
                }
            }
        });
        isFirstWord = false;
    });

    results = results.filter(item => !item.removed);
    results.sort((a, b) => b.score + b.extraScore - a.score - a.extraScore || a.entryId - b.entryId || a.formId - b.formId);

    // if non-fuzzy matches exist, then remove all fuzzy matches
    words.forEach(word => {
        results.forEach(item => {
            let score = backtrackSearch(word, item.words, 0, onlyOneWord ? 10000 : 1).score;
            if (score < 0) { item.removed = true; }
        });
    });
    let newResults = results.filter(item => !item.removed);
    if (newResults.length > 0) results = newResults;

    // remove duplicates
    let ids = []; newResults = [];
    for (let i = 0; i < results.length; i++) {
        let id = results[i].entryId;
        if (!ids.includes(id)) {
            // prefer full name over family name, if possible.  extraScore is not used.
            ids.push(id);
            newResults.push(results.filter(result => result.entryId === id).sort((a, b) => b.score - a.score || (a.formId === 0 ? 1 : b.formId === 0 ? -1 : a.formId - b.formId))[0]);
        }
    }
    results = newResults;

    // return first 10 items along with total match count
    const total = results.length;
    if (total === 0) return null;
    return {
        items: total > 10 ? results.slice(0, 10) : results,
        total: total
    };
}

// returns a score which equals (# of adjacent pairs of letters) * 3 + (unused fuzzy points) * 10 + (words matching only the initial) * 1 + (full words) * 5
// fuzzy is the # of letters we are allowed to throw away from the input
// when computeHl is true, returns which letters are matched and highlighted (will be changed to '+')
const adjacentPairScore = 3, fuzzyPointScore = 10, initialOnlyBonus = 1, fullWordBonus = 5;
function backtrackSearch(text, words, fuzzy, wordLimit, computeHl) {
    if (computeHl) {
        var hl = [];
        words.forEach(word => hl.push(word));
    }

    if (text === '') return { score: fuzzy * fuzzyPointScore, hl: hl };
    if (wordLimit === 0) return { score: -10000, hl: hl };
    if (!wordLimit) wordLimit = 10000;

    let score = -10000;
    let originalText = text;

    function addResult(result, index, textHl) {
        if (result.score > score && result.score >= 0) {
            score = result.score;
            if (computeHl) {
                hl = [];
                for (let i = 0; i < words.length; i++) {
                    if (i === index) {
                        hl.push(textHl);
                    } else if (i < index) {
                        hl.push(result.hl[i]);
                    } else if (i > index) {
                        hl.push(result.hl[i - 1]);
                    }
                }
            }
        }
    }

    for (let index = 0; index < words.length; index++) {
        text = originalText;
        let word = words[index];
        let textHl = word;
        if (word[0] === "'" && text[0] !== "'") text = "'" + text;
        if (text[0] !== word[0] || (word[0] === "'" && text[1] !== word[1])) continue;
        let newWords = [], firstWordScore = 0;
        for (let i = 0; i < words.length; i++) { if (i !== index) newWords.push(words[i]); }

        let isContinuous = false, isFullWord = true;
        for (let i = 0; i < word.length; i++) {
            if (text[0] === word[i]) {
                if (isContinuous) firstWordScore += adjacentPairScore;
                isContinuous = true;

                if (computeHl && !(i === 0 && word[i] === '-')) {
                    textHl = textHl.substr(0, i) + '+' + textHl.substr(i + 1);
                }

                // try to go to the next word and see if it matches
                text = text.substr(1);
                let result = backtrackSearch(text, newWords, fuzzy, wordLimit - 1, computeHl);
                result.score += firstWordScore;
                if (i === 0) result.score += initialOnlyBonus; // extra point for matching only the initial
                if (isFullWord && i === word.length - 1) result.score += fullWordBonus;
                addResult(result, index, computeHl && textHl);

                if (fuzzy > 0) {
                    // now, assume text[0] is mistyped and go to the next word
                    let result = backtrackSearch(text.substr(1), newWords, fuzzy - 1, wordLimit - 1, computeHl);
                    result.score += firstWordScore;
                    if (isFullWord && i === word.length - 1) result.score += fullWordBonus;
                    addResult(result, index, computeHl && textHl);
                }
            } else {
                isContinuous = false;
                isFullWord = false;

                if (fuzzy > 0 && text[1] && text[1] === word[i]) {
                    // now, assume the text[0] is mistyped and continue the current word
                    // put '-' in front to ensure only this word is matched
                    newWords.push('-' + word.substr(i));
                    let result = backtrackSearch('-' + text.substr(1), newWords, fuzzy - 1, wordLimit, computeHl);
                    result.score += firstWordScore;
                    if (computeHl) {
                        let newHl = result.hl.pop().replace('-', textHl.substr(0, i));
                        let swapped = text[0] === word[i + 1];
                        if (swapped && newHl[i + 1] !== '+') {
                            newHl = newHl.substr(0, i + 1) + '+' + newHl.substr(i + 2);
                            result.score += adjacentPairScore;
                        }
                        addResult(result, index, newHl);
                    } else {
                        addResult(result, index);
                    }
                    newWords.pop();
                }
            }
        }
    }
    return { score: score, hl: hl };
}

function safeDecodeURI(str) {
    try {
        return decodeURI(str);
    } catch (_) {
        return str;
    }
}

function onHashChange() {
    let hash = (safeDecodeURI(window.location.hash) || '#').substring(1);
    if (window.location.search) {
        let href = window.location.href;
        let params = new URL(href).searchParams;
        if (params.has('i')) {
            if (hash) {
                window.history.pushState('', '', href.replace(/\?.+$/, '') + '#' + hash);
            } else {
                hash = params.get('i');
            }
        }
    }

    setMetaDescription(hash);

    hideIpaExplainer();
    closeSearch();
    stopPlayback();
    activeItem = undefined;
    $('.count').empty();
    document.body.classList.toggle('detail', !!hashes[hash]);
    $('.tabs-container .tab').removeClass('tab-selected').removeAttr('aria-current');

    if (hash.length === 1 && data.items[hash]) {
        activeInitial = hash;
        $('.tabs-container .tab[data-header=' + hash + ']').addClass('tab-selected');
        loadIndex(hash);
    } else if (hashes[hash]) {
        activeInitial = hashes[hash].initial;
        activeItem = hashes[hash].item;
        loadActiveItem();
    } else if (hash.startsWith('debug-') && ipaConversion[hash.substr(6)]) {
        debugLoadLanguage(hash.substr(6));
    } else {
        activeInitial = 'A';
        $('.tabs-container .tab[data-header=A]').addClass('tab-selected');
        loadIndex('A');
    }

    const selected = $('.tab[data-header="' + activeInitial + '"]').addClass('tab-selected').attr('aria-current','page')[0];
    if (selected) {
        const bar = selected.parentElement;
        bar.scrollLeft = selected.offsetLeft - bar.clientWidth / 2 + selected.offsetWidth / 2;
    }
    window.scrollTo(0,0);
}

function debugLoadLanguage(lang) {
    $('h1#the-h1').removeClass('index-h1').text(getString('lang-' + lang));
    document.title = getString('title') + ' – ' + getString('title-text');

    const $content = $('#content');
    $content.html('');

    ipaType = 'debug';
    $('.under-header').html(getIpaSelectors());

    let regex = new RegExp('\\{\\{ip[ab]\\|' + lang + '\\|[^\\}]*\\}\\}');
    $.each(data.items, function (_key, value) {
        value.forEach(function (item) {
            if (!item.forms) return;
            item.forms.forEach(function (form) {
                if (!form.prons) return;
                form.prons.forEach(function (pron) {
                    let match = pron.match(regex);
                    if (match) {
                        let str = match[0];
                        match = pron.match(/\{\{audio\|.*?\}\}/);
                        if (match) str += ' ' + match[0];
                        $content.append($('<div>').html(expandTemplates(str)));
                    }
                });
            });
        });
    });

    changeIpaType('std');
}

function getIpaSelectors(isIndex) {
    const bar = $('<div class="ipa-selectors">');
    if (isIndex && ipaType !== 'broad') ipaType = 'std*';
    if (!isIndex && ipaType === 'std*') ipaType = 'std';
    const modes = [['broad', label('宽式音标','Broad IPA')], [isIndex ? 'std*' : 'std', label('窄式音标','Narrow IPA')]];
    if (!isIndex) modes.push(['audio', getString('ipa-selector-audio')]);
    for (const [value, text] of modes) {
        const button = $('<button type="button" class="ipa-selector">').text(text).attr('aria-pressed', value === ipaType);
        if (value === 'audio') button.addClass('hide-if-audio-is-std');
        button.click(() => {
            bar.children().attr('aria-pressed', 'false');
            button.attr('aria-pressed', 'true');
            changeIpaType(value);
        });
        bar.append(button);
    }
    return bar;
}

function audioButton(file, title) {
    const info = htmlEncode(label('播放发音', 'Play pronunciation') + (title ? ' · ' + title : ''));
    return '<button type="button" class="audio" aria-label="' + info + '" title="' + info + '">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6m3-9q6 6 0 12"/></svg>' +
        '<audio preload="none" src="./audio/' + file + '"></audio></button>';
}

function findAudioForPronLine(lines, pronIdx) {
    const line = lines[pronIdx];
    if (!line) return null;
    const direct = line.match(/\{\{audio\|([^}|]+)/);
    if (direct) return direct[1];
    if (!line.replace(/^\*+/, '').startsWith('>')) {
        let fallback = null;
        for (let j = pronIdx + 1; j < lines.length; j++) {
            const child = lines[j].replace(/^\*+/, '');
            if (!child.startsWith('>')) break;
            const match = child.match(/\{\{audio\|([^}|]+)/);
            if (match) {
                if (child.includes('|orig*}}') || child.includes('|orig|')) return match[1];
                if (!fallback) fallback = match[1];
            }
        }
        return fallback;
    }
    return null;
}

function makeRow(item, row) {
    const hash = item.title.replace('|', '').replaceAll(' ', '_').replace(/[‘’]/g, "'");
    const link = $('<a class="entry-link">').attr('href', '#' + hash).append(row.children().first());
    const localName = row.find('.index-translit').first().detach();
    if (localName.length) link.append($('<span class="mobile-name">').append(localName.clone()));
    const cells = [$('<div class="readings">'), $('<div class="readings">')];
    const lines = item.forms[0].prons;
    const seen = new Set();
    const renderedBaseLangs = new Set();

    row.children('[data-pron-idx]').each(function () {
        const code = $(this).find('.lang-code').text();
        if (code && code !== 'en~' && !code.includes('-')) {
            renderedBaseLangs.add(code);
        }
    });

    row.children('[data-pron-idx]').each(function () {
        const code = $(this).find('.lang-code').text();
        if (!code) return;
        const language = code.replace('~', '');
        const english = code === 'en~';
        if (!english && language.includes('-') && renderedBaseLangs.has(language.split('-')[0])) return;
        const pronIdx = Number(this.dataset.pronIdx);
        const soundFile = findAudioForPronLine(lines, pronIdx);
        const block = $('<div class="reading">');
        if (soundFile && !seen.has(soundFile)) {
            block.append(audioButton(soundFile, item.forms[0].text + ' · ' + language));
            seen.add(soundFile);
        } else {
            block.append('<span class="silent"></span>');
        }
        $(this).find('.center-dot').remove();
        block.append(this);
        cells[english ? 1 : 0].append(block);
    });
    row.empty().append(link, $('<div class="local-name">').append(localName), ...cells,
        '<svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>');
}

function loadIndex(initial) {
    if (!data.items[initial]) return;

    const $content = $('#content');
    $content.html('');

    $('#the-h1').addClass('index-h1').text(initial);
    activeInitial = initial;
    document.title = getString('title') + ' – ' + getString('title-text');

    $('.under-header').html(getIpaSelectors(true));
    const count = data.items[initial].length;
    $('.count').text(count + label(' 个词条', count === 1 ? ' entry' : ' entries'));

    const translit = getTranslitRegex();

    data.items[initial].forEach(function (item) {
        const $item = $('<div class="index-item">');
        $item.data('item', item);
        $item.append($( '<span><span class="bold-term">' + item.title.replace('|', '</span>') + '</span>' ));

        if (initial.length === 1 && item.forms && item.forms[0].prons) {
            item.forms[0].prons.forEach(function (str, pronIdx) {
                var match = str.match(/^[> ]*\{\{(en)\|orig[^}]*\}\} \/([^\/]+)\//);
                if (match) { // native pronunciation in English
                    $item.append($( '<span data-pron-idx="' + pronIdx + '"> <span class="center-dot">⋅</span>&nbsp;<span class="lang-code" title="' + langName(match[1]) + '">' + match[1] + '</span> /' + expandTemplates(match[2], 'index') + '/</span>' ));
                    return;
                }
                match = str.match(/^[> ]*\{\{([^|}+]+)[^|}]*\|orig[^}]*\}\} (\{\{ip[ab]\|[^\}]+\}\})/);
                if (match) { // native pronunciation in {{ipa|lang|...}}
                    $item.append($( '<span data-pron-idx="' + pronIdx + '"> <span class="center-dot">⋅</span>&nbsp;<span class="lang-code" title="' + langName(match[1]) + '">' + match[1] + '</span> ' + expandTemplates(match[2], 'index') + '</span>' ));
                    return;
                }
                match = str.match(/^[> ]*\{\{([^|}+]+)[^|}]*\|orig[^}]*\}\} (.*?) (\{\{ip[ab]\|[^\}]+\}\})/);
                if (match) { // native pronunciation with a different script
                    $item.append($( '<span data-pron-idx="' + pronIdx + '"> <span class="center-dot">⋅</span>&nbsp;<span class="lang-code" title="' + langName(match[1]) + '">' + match[1] + '</span> ' + expandTemplates(match[2], 'index') + ' ' + expandTemplates(match[3], 'index') + '</span>' ));
                    return;
                }
                match = str.match(/^[> ]*\{\{en\|aprx[^}]*\}\} (\{\{ip[ab]\|[^\}]+\}\})/);
                if (match) { // English approximation
                    $item.append($( '<span data-pron-idx="' + pronIdx + '"> <span class="center-dot">⋅</span>&nbsp;<span class="lang-code" title="' + langName('en').replace(/^(.+)$/, langName('aprx')) + '">en~</span> ' + expandTemplates(match[1], 'index') + '</span>' ));
                }
                if (translit) {
                    match = str.match(translit);
                    if (match) {
                        $item.append($( '<span> <span class="center-dot">⋅</span>&nbsp;<span class="index-translit">' + match[1] + '</span></span>' ));
                    }
                }
            });
        }

        makeRow(item, $item);
        $content.append($item);
    });

    changeIpaType(ipaType);
}

function appendPronList(array, $content, expanderGroup) {
    let anyStarred = false;

    const $list = $('<ul class="pron-list">');
    array.forEach(function (str) {
        let level = 0, starred = false;
        if (str.startsWith('*')) { starred = true; str = str.substring(1); }
        while (str.startsWith('>')) { level++; str = str.substring(1); }
        str = str.trim();
        // starred item in user's language becomes unstarred
        starred &= !( str.startsWith('{{' + langShort + '|') || str.startsWith('{{' + langShort + '}') );
        anyStarred |= starred;

        $list.append($('<li class="level-' + level + (starred ? ' pron-optional-' + expanderGroup + ' hidden' : '') + '">').html( expandTemplates(str) ));
    });
    $content.append($list);

    if (anyStarred) {
        const $expander = $('<div>').append(
            $('<button type="button" class="expander no-select" aria-expanded="false">').text('⏷ ' + getString('show-more'))
        );
        $content.append($expander);
        $expander.find('.expander').data('expanded', 'false').data('target', 'pron-optional-' + expanderGroup).click(function () {
            const $this = $(this), target = $this.data('target');
            if ($this.data('expanded') === 'true') {
                $this.data('expanded', 'false').attr('aria-expanded', 'false').text('⏷ ' + getString('show-more'));
                $('li.' + target).addClass('hidden');
            } else {
                $this.data('expanded', 'true').attr('aria-expanded', 'true').text('⏶ ' + getString('show-less'));
                $('li.' + target).removeClass('hidden');
            }
        });

        expanderGroup++;
    }
}

function loadActiveItem() {
    if (!activeItem) return;
    activeReferences = [];
    needIpaSelector = false;

    const $content = $('#content');
    $content.html('');

    let h1Text = activeItem['alt-title'] ? activeItem['alt-title'][langLong] ||
        activeItem['alt-title'][langShort] ||
        activeItem['alt-title']['en'] ||
        activeItem.title : activeItem.title;
    document.title = h1Text.replace('|', '') + ' - ' + getString('title') + ' - ' + getString('title-text');
    let h1Html = h1Text.replace('|,', ',|').replace(/\|(.*)/, '<span class="h1-lighter">$1</span>');
    if (!activeItem.forms) h1Html = '<span class="no-sc">' + h1Html + '</span>';
    $('#the-h1').removeClass('index-h1').html(h1Html);

    const back = activeInitial.length === 1 ? activeInitial : 'A';
    const bar = $('.under-header').empty().append($('<a>').attr('href','#' + back).text('← ' + label('返回索引','Back to index')));
    if (activeItem.forms) bar.append(getIpaSelectors());

    if (activeItem.notes) {
        activeItem.notes.forEach(note => {
            let str = typeof note === 'string' ? note : (note[langLong] || note[langShort] || note['en'] || '');
            activeReferences.push(expandTemplates(str));
        });
    }

    if (activeItem.desc) {
        let desc = activeItem.desc;
        let args = desc.split('|'), html = getString('desc-template-' + args[0]);

        html = html.replaceAll('$o', '{{occ|' + args[1].replaceAll(' ', '|') + '}}');
        html = html.replaceAll('$c', '{{and|' + args[2].split(' ').map(arg => '{{string|dem-' + arg + '|' + arg + '}}').join('|') + '}}');
        let born = args[3].includes(' ') ? '{{' + args[3].replaceAll(' ', '|').replace(/^c\|/, 'circa|') + '}}' : args[3];
        if (!args[4]) {
            html = html.replaceAll('$y', '{{born|' + born + '}}');
        } else if (args[4] === '%') {
            html = html.replaceAll('$y', born);
        } else {
            let dead = args[4].includes(' ') ? '{{' + args[4].replaceAll(' ', '|').replace(/^c\|/, 'circa|') + '}}' : args[4];
            html = html.replaceAll('$y', '{{lifespan|' + born + '|' + dead + '}}');
        }

        $content.append($('<div class="entry-description">').html( expandTemplates(html) ));
    }

    if (activeItem.content || activeItem.intro) {
        if (activeItem.content) {
            var originalIpaType = ipaType;
            ipaType = 'std';
        }
        let content = activeItem.content || activeItem.intro;
        if (typeof content === 'object') { content = content[langLong] || content[langShort] || content['en'] || ''; }
        if (Array.isArray(content)) { content = content.join(' '); }
        $content.append($('<div class="content-article">').html( expandTemplates(content) ));
    }

    let expanderGroup = 0;
    if (activeItem.forms) {
        $content.append($( '<h2>' + getString('header-pronunciation') + '</h2>' ));
        activeItem.forms.forEach(function (form) {
            $content.append($( '<h3>' + form.text + ' <span class="text-tag h3-space-before"><span class="hidden-inline">(</span>' + getString('form-type-' + form.type) + '<span class="hidden-inline">)</span></span>' + '</h3>' ));
            if (form.alt) {
                $content.append($('<div class="alternative-spellings">').html( getString('alternative-spellings') + ' ' + form.alt.map(alt => '<span class="alternative-spelling">' + htmlEncode(alt) + '</span>').join(', ') ));
            }
            if (form.prons) {
                appendPronList(form.prons, $content, expanderGroup);
                expanderGroup++;
            }
        });
    }

    if (activeItem.orth) {
        $content.append($( '<h2>' + getString('header-orthography') + '</h2>' ));
        appendPronList(activeItem.orth, $content, expanderGroup);
    }

    if (activeItem.links) {
        $content.append($( '<h2>' + getString('header-external-links') + '</h2>' ));
        const $list = $('<ul>');
        activeItem.links.forEach(function (str) {
            str = expandTemplates(str);
            $list.append($('<li>').html( str ));
        });
        if (activeItem.wd && /Q[0-9]+/.test(activeItem.wd)) {
            $list.append($('<li>').html( expandTemplates('{{wikidata|' + activeItem.wd + '}}') ));
        }
        $content.append($list);
    }

    if (activeReferences.length > 0) {
        $content.append($( '<h2>' + getString('header-references') + '</h2>' ));
        const $list = $('<ol class="reference-list">');
        let refNum = 0;
        activeReferences.forEach(function (str) {
            str = expandTemplates('{{' + str + '}}') || expandTemplates('{{string|' + str + '}}') || expandTemplates(str);
            $list.append($('<li id="ref-' + (++refNum) + '">').html( str ));
        });
        $content.append($list);
    }

    initPage();
    if (originalIpaType) {
        ipaType = originalIpaType;
    }

    if (window.gtag) {
        let gtagTitle = activeItem.title.replace('|', '');
        if (!firedEvents.includes(gtagTitle)) {
            firedEvents.push(gtagTitle);
            gtag('event', 'entry_view', {
                'event_category': 'entries',
                'event_label': gtagTitle
            });
        }
    }
}

function initPage() {
    // require
    let intendedIpaType = ipaType;
    $('div[data-require]').each(function () {
        const $this = $(this);
        let src = $this.data('require');
        $.ajax({
            url: cdnPrefix + '/content/' + src,
            success: function (data) {
                $this.removeAttr('data-require').html( expandTemplates(data) );
                let originalIpaType = ipaType;
                ipaType = intendedIpaType;
                initPage();
                ipaType = originalIpaType;
            },
            error: function () {
                $this.removeAttr('data-require').addClass('content-ajax-fail').html( getString('content-ajax-fail') );
            }
        });
    });

    // show ipa
    changeIpaType(ipaType);

    // set ipa selector
    if (!needIpaSelector) {
        $('.ipa-selectors').addClass('hidden');
    } else if (needIpaSelector === 'std') {
        $('.hide-if-audio-is-std').addClass('hidden');
    }
}

function changeIpaType(type) {
    ipaType = type;
    $('span.ipa[data-src]').each(function () {
        const $this = $(this);
        $this.html(getIpa($this.data('src'), $this.data('lang'), $this.hasClass('ipa-broad') ? 'broad' : $this.hasClass('ipa-keep') ? 'keep' : type));
    });
}

const ipaComponentMaxLength = 6;
function onIpaClick() {
    clearTimeout(setTimeoutHide);

    const $explainer = $('#ipa-explainer-container');
    const $container = $('body');
    const $this = $(this).closest('span.ipa-word');
    const ipa = $this.text().normalize('NFD');
    const position = $this.offset();

    let html = '', inPrefix = false;

    for (let i = 0; i < ipa.length; i++) {
        if ('-,'.includes(ipa[i])) {
            html += '</span>' + htmlEncode(ipa[i]) + '<span class="ipa-unit">';
            continue;
        } if (ipa[i] === '.') {
            html += '</span><span class="ipa-dot">.</span><span class="ipa-unit">';
            continue;
        } if ('ˈˌ¹²'.includes(ipa[i])) {
            let stressClass = (html === '' || html.endsWith('.</span><span class="ipa-unit">')) ? 'ipa-stress-mark' : 'ipa-stress-inside-syllable';
            html += '</span><span class="' + stressClass + ' ipa-unit">' + htmlEncode(ipa[i]) + '</span><span class="ipa-unit">';
            continue;
        } if ('ꜜꜛ'.includes(ipa[i]) && ipa[i + 1] === 'ː') {
            html += '<span class="ipa-embedded-unit ipa-unit">' + ipa[i] + '</span>ː</span><span class="ipa-unit">';
            i++;
            continue;
        }

        for (var j = ipaComponentMaxLength; j > 0; j--) {
            if (i + j > ipa.length) continue;
            if (data.ipa[ipa.substr(i, j)]) break;
        }
        if (j === 0) {
            html += '</span><span class="ipa-unit">' + htmlEncode(ipa[i]) + '</span><span class="ipa-unit">';
            continue;
        }
        let d = data.ipa[ipa.substr(i, j)];
        if (d.startsWith('M') || d.startsWith('Z')) {
            html += htmlEncode(ipa.substr(i, j));
        } else {
            if (inPrefix) {
                html += htmlEncode(ipa.substr(i, j));
            } else {
                html += '</span><span class="ipa-unit">' + htmlEncode(ipa.substr(i, j));
            }
            inPrefix = d.startsWith('P');
        }
        i += j - 1;
    }
    html = '<span class="ipa-unit">' + html + '</span>';
    html = html.replace(/([˥˦˧˨˩])<\/span><span class="ipa-unit">(?=[˥˦˧˨˩])/g, '$1').replace(/<span class="ipa-unit"><\/span>/g, '');
    html = html.normalize('NFC');
    $explainer.find('span.ipa-display').html(html);

    $explainer.find('span.ipa-unit')
        .attr({ tabindex: '0', role: 'button' })
        .on('click', function () {
            if ($(this).hasClass('ipa-unit-indirect-highlight')) return;
            $('.ipa-unit-highlight').removeClass('ipa-unit-highlight');
            $('.ipa-unit-indirect-highlight').removeClass('ipa-unit-indirect-highlight');
            $(this).addClass('ipa-unit-highlight').parent('.ipa-unit').addClass('ipa-unit-indirect-highlight');
            onIpaUnitClick();
        })
        .on('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                $(this).trigger('click');
            }
        })
        .hover(function () {
            $(this).addClass('ipa-unit-highlight').parent('.ipa-unit').addClass('ipa-unit-indirect-highlight');
        }, function () {
            $(this).removeClass('ipa-unit-highlight').parent('.ipa-unit').removeClass('ipa-unit-indirect-highlight');
        });

    const popupWidth = $explainer.outerWidth();
    const popupHeight = $explainer.outerHeight();
    let left = position.left + $this.outerWidth() / 2 - popupWidth / 2;
    left = Math.min(left, $container.width() - popupWidth - 8);
    left = Math.max(left, 8);
    const scrollTop = $(window).scrollTop();
    const viewBottom = scrollTop + $(window).height();
    let top = position.top + $this.outerHeight() + 10;
    if (top + popupHeight > viewBottom - 12) {
        const flippedTop = position.top - popupHeight - 10;
        if (flippedTop >= scrollTop + 12) {
            top = flippedTop;
        }
    }
    explainerShowing = true;
    $explainer.css({ left: left, top: top });
    $explainer.show(200).focus();
}

function onIpaUnitClick() {
    const $this = $('span.ipa-unit.ipa-unit-highlight:not(.ipa-unit-indirect-highlight)');
    const ipa = $this.clone().children().remove().end().text().normalize('NFD'); // get text without child elements

    let seq = [], code = [];

    if (/^[˥˦˧˨˩]+$/.test(ipa)) {
        seq.push({
            text: ipa,
            data: ''
        });
    } else {
        for (let i = 0; i < ipa.length; i++) {
            for (var j = ipaComponentMaxLength; j > 0; j--) {
                if (i + j > ipa.length) continue;
                if (data.ipa[ipa.substr(i, j)]) break;
            }
            if (j === 0) break;

            let d = data.ipa[ipa.substr(i, j)];
            if (d.startsWith('#')) {
                let e = d.substr(1).trim().split(' ');
                for (let k = 0; k < e.length; k++) {
                    seq.push({
                        text: e[k],
                        data: data.ipa[e[k]]
                    });
                    code.push(data.ipa[e[k]]);
                }
            } else if (d.includes('#')) {
                let index = d.indexOf('#');
                code.push(d.substr(0, index).trim());
                let e = d.substr(index + 1).trim().split(' ');
                for (let k = 0; k < e.length; k++) {
                    seq.push({
                        text: e[k],
                        data: data.ipa[e[k]]
                    });
                }
            } else {
                seq.push({
                    text: ipa.substr(i, j),
                    data: data.ipa[ipa.substr(i, j)]
                });
                code.push(data.ipa[ipa.substr(i, j)]);
            }
            i += j - 1;
        }
    }

    const $explainer = $('#ipa-explainer-container');
    $explainer.find('.ipa-detail-placeholder').addClass('hidden');
    const $detail = $explainer.find('.ipa-detail');
    $detail.html('').removeClass('hidden');

    seq.splice(0, 0, {
        text: ipa,
        data: code.join(' ')
    });

    // throw class Z symbols to the end
    let moved = 0;
    for (let i = 1; i < seq.length; i++) {
        if (seq[i - moved].data.startsWith('Z')) {
            let slice = seq.splice(i - moved, 1);
            seq.splice(seq.length, 0, slice[0]);
            moved++;
        }
    }

    // add to dom
    for (let i = 0; i < seq.length; i++) {
        const item = seq[i];
        const $item = $('<div class="ipa-detail-item level-' + (i === 0 ? 0 : 1) + '">');

        let text = item.text;
        if (text === '◌') continue;
        if ('̰̤̮̩̯̥̬̪̺̝̞̟̠̹̜̼̘̙̻͓̻̃̈̆̍̑̊̌͆͗͑̽̏̀̄́̋̂̌᷅᷄᷈̚ᵊˠʰʲʷᵝˤˀˢᶻᶴᶾᶳᶼᶝᶽʵʴ˞ːˑ⁎'.includes(text[0])) { text = '◌' + text; }
        if (text.length === 1 && 'ᵈᵗᵐⁿ'.includes(text[0])) { text = text + '◌'; }
        text = text.normalize('NFC');
        const $header = $('<span class="ipa" lang="fonipa">').text(text);
        $item.append($('<div class="ipa-detail-item-header">').append($header));

        let prevType;
        for (let j = 0; j < code.length; j++) if ('CV'.includes(code[j][0])) { prevType = code[j][0]; break; }
        const $body = $('<div class="ipa-detail-item-body">').text(getIpaName(item.text, item.data, prevType));
        $item.append($body);

        $detail.append($item);

        if (i === 0) {
            if (seq.length > 2) {
                const $subheader = $('<div class="ipa-detail-subheader no-select">').text(getString('ipa-detail-subheader'));
                $detail.append($subheader);
            } else {
                break;
            }
        }
    }
}

function getIpaName(text, code, prevType) {
    function cleanUp(result) {
        while (result.includes('  ')) result = result.replace('  ', ' ');
        result = result.trim();
        result = result[0].toUpperCase() + result.substr(1);
        return result;
    }

    if (data.strings['ipa-symbol-' + text]) {
        return cleanUp(getString('ipa-symbol-' + text));
    }
    let keyDepOnPrevType = 'ipa-symbol-after-' + (prevType === 'C' ? 'consonant' : prevType === 'V' ? 'vowel' : 'others') + '-' + text;
    if (data.strings[keyDepOnPrevType]) {
        return cleanUp(getString(keyDepOnPrevType));
    }
    if (/^[˥˦˧˨˩]+$/.test(text)) {
        return cleanUp(getString('ipa-symbol-tone-marks'));
    }

    let words = code.split(' ');
    for (let i = 0; i < words.length; i++) {
        var match = words[i].match(/^([CV])\.(\d+)\.(\d+)(\.[a-zA-Z]+)?/);
        if (match) break;
    }
    if (!match) return '';

    let type = match[1], n1 = parseInt(match[2]), n2 = parseInt(match[3]), flags = (match[4] || '.').substr(1).toLowerCase();

    // compute M.x.x.x
    for (let i = 0; i < words.length; i++) {
        const m = words[i].match(/^[MP]\.([+\-=<>0])(\d*)\.([+\-=<>0])(\d*)(\.(([+\-][a-zA-Z])+))?$/);
        if (!m) continue;
        switch (m[1]) {
            case '+': n1 += parseInt(m[2]); break;
            case '-': n1 -= parseInt(m[2]); break;
            case '=': n1  = parseInt(m[2]); break;
            case '>': n1 += Math.sign(parseInt(m[2]) - n1); break;
            case '<': n1 -= Math.sign(parseInt(m[2]) - n1); break;
        }
        switch (m[3]) {
            case '+': n2 += parseInt(m[4]); break;
            case '-': n2 -= parseInt(m[4]); break;
            case '=': n2  = parseInt(m[4]); break;
            case '>': n2 += Math.sign(parseInt(m[4]) - n2); break;
            case '<': n2 -= Math.sign(parseInt(m[4]) - n2); break;
        }
        if (m[5]) {
            for (let j = 0; j < m[6].length / 2; j++) {
                if (m[6][2 * j] === '+' && !flags.includes(m[6][2 * j + 1]))
                    flags += m[6][2 * j + 1];
                if (m[6][2 * j] === '-' && flags.includes(m[6][2 * j + 1]))
                    flags = flags.replace(m[6][2 * j + 1], '');
            }
        }
    }

    if (type === 'C') {
        let result = getString('ipa-consonant-template');
        result = result.replace('$1', data.strings['ipa-consonant-type-' + n1 + '-pos-' + n2] ? getString('ipa-consonant-type-' + n1 + '-pos-' + n2) : getString('ipa-consonant-type-' + n1));
        result = result.replace('$2', data.strings['ipa-consonant-pos-' + n2 + '-type-' + n1] ? getString('ipa-consonant-pos-' + n2 + '-type-' + n1) : getString('ipa-consonant-pos-' + n2));
        'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach(a => {
            let key = 'ipa-consonant-attr-' + a + '-' + (flags.includes(a) ? 'true' : 'false');
            result = result.replace('$' + a, data.strings[key] ? getString(key) : '');
        });
        return cleanUp(result);
    }
    if (type === 'V') {
        let result = getString('ipa-vowel-template');
        result = result.replace('$1', getString('ipa-vowel-openness-' + n1));
        result = result.replace('$2', getString('ipa-vowel-backness-' + n2));
        'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach(a => {
            let key = 'ipa-vowel-attr-' + a + '-' + (flags.includes(a) ? 'true' : 'false');
            result = result.replace('$' + a, data.strings[key] ? getString(key) : '');
        });
        return cleanUp(result);
    }
}

function hideIpaExplainer() {
    explainerShowing = false;
    const $explainer = $('#ipa-explainer-container');
    $explainer.hide();
    $explainer.find('.ipa-detail').addClass('hidden').html('');
    $explainer.find('.ipa-detail-placeholder').removeClass('hidden');
}

function setMetaDescription(hash) {
    let str = '';
    if (hash && hash.length > 1 && hashes[hash]) {
        let item = hashes[hash].item;
        if (item.forms) {
            item.forms.forEach(form => {
                let prons = form.prons;
                let laText = '';
                if (!prons) return;

                for (var i = 0; i < prons.length; i++) {
                    let pron = prons[i];
                    // give Latin an exception
                    let match = /\{\{lang\|la\b[^|}]*\|([^|}]+)\}\}/.exec(pron);
                    if (match) {
                        laText = match[1];
                    }
                    match = /^[> ]*\{\{([^|}+]+)[^|}]*\|orig[^}]*\}\} \{\{ip[ab]\|[^|}]+\|()([^}]+)\}\}/.exec(pron)
                        || /^[> ]*\{\{([^|}+]+)[^|}]*\|orig[^}]*\}\} (.*?) \{\{ip[ab]\|[^|}]+\|([^}]+)\}\}/.exec(pron);
                    if (match) {
                        str += ((/^la\b/.test(match[1]) && laText) ? laText : form.text) +
                            ' (' + langName(match[1], 'en') + '): ' + getPlainIpa(match[1], match[3], 'broad') + '. ';
                    }
                }
            });
        }
    }
    str = str || 'A pronunciation dictionary of mathematicians\' names, with IPA transcriptions and audio samples.';
    str = str.substr(0, 160).replace(/ [^ ]*$/, '');

    $('meta[name=description]').attr('content', str);
}

function langName(lang, outLang) {
    const name = data.strings['lang-' + lang];
    if (!name) return lang;
    return name[outLang || ''] || name[langLong] || name[langShort] || name['en'] || lang;
}

function getString(stringId) {
    const str = data.strings[stringId];
    if (!str) return stringId;
    return str[langLong] || str[langShort] || str['en'];
}

const translitRegex = {
    zh: /^[>* ]*\{\{zh\|tran\}\} \{\{lang\|zh\|([^{|}]+)(\|[^{|}]*)*\}\}/
}

function getTranslitRegex() {
    return translitRegex[langLong] || translitRegex[langShort];
}

function htmlEncode(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function expandTemplates(str, mode) {
    if (typeof str !== 'string') {
        str = str[langLong] || str[langShort] || str['en'] || '';
    }

    str = str.replace(/ (\{\{(ref|audio|dialect))/g, '~$1'); // don't break the line before these

    for (let i = 0; i < str.length; i++) {
        switch (str[i]) {
            case '~':
                str = str.substring(0, i) + '&nbsp;' + str.substring(i + 1);
                i += 5;
                break;
            case '{':
                if (str[i + 1] === '{') {
                    const template = readTemplate(str, i);
                    if (template) {
                        let result = '', realName = template.name, goOn, ignoreSpace;
                        if (realName !== 'tran' && data.strings['lang-' + realName]) realName = '-lang';
                        else if (data.strings['tran-' + realName]) realName = '-tran';

                        switch (realName) {
                            case '-lang':
                                let name = langName(template.name), plainName = name;
                                if (template.args[0] === 'aprx' || template.args[0] === 'tran') { template.args.splice(0, 1); }
                                while (template.args[0] && template.args[0].endsWith('*')) { template.args.splice(0, 1); }
                                result = '<span class="lang-code-light" lang="" title="' + plainName + '"><span class="hidden-inline">[</span>' +
                                    template.name.replace(/\+.+/, '') + '<span class="hidden-inline">]</span></span> ' +
                                    template.args.map(arg => expandTemplates('{{tag' + (arg === 'orig' ? '-green' : arg.startsWith('need-') ? '-red' : '') + '|' + getString('tag-' + arg) + '}}')).join(' ') +
                                    ' <span class="lang-name">' + expandTemplates(name) + '</span>' + getString('colon');
                                goOn = true;
                                ignoreSpace = true;
                                break;
                            case '-tran':
                                result = '<span class="tran-name">' + expandTemplates( getString('tran-' + template.name) ) + '</span>' + getString('colon');
                                ignoreSpace = true;
                                break;
                            case 'audio':
                                result = audioButton(template.args[0]);
                                break;
                            case 'dict':
                                result = getString('dict-form') + getString('colon');
                                goOn = true;
                                ignoreSpace = true;
                                break;
                            case 'ipa':
                                needIpaSelector = needIpaSelector || 'std';
                                let ipaString = template.args.length > 2 ? ('<' + template.args.slice(1).join('/') + '>') : template.args[1];
                                if (/<[^>]*\/[^>]*\//.test(ipaString)) needIpaSelector = 'audio';
                                result = '<span class="ipa" lang="fonipa" data-lang="' + htmlEncode(template.args[0]) + '" data-src="' + htmlEncode(ipaString) + '"></span>';
                                goOn = true;
                                break;
                            case 'ipb':
                                result = '<span class="ipa ipa-broad" lang="fonipa" data-lang="' + htmlEncode(template.args[0]) + '" data-src="' + htmlEncode(template.args[1]) + '"></span>';
                                goOn = true;
                                break;
                            case 'ipc':
                                result = '<span class="ipa ipa-keep" lang="fonipa" data-src="' + htmlEncode(template.args[0]) + '"></span>';
                                goOn = true;
                                break;
                            case 'ipd':
                                result = '<span class="ipa ipa-keep ipa-display" lang="fonipa" data-src="' + htmlEncode(template.args[0]) + '"></span>';
                                goOn = true;
                                break;
                            case 'lang':
                                var rtl = ['ar', 'fa', 'he', 'yi'].includes(template.args[0]);
                                result = '<span lang="' + template.args[0] + '"' + (rtl ? ' dir="rtl"' : '') + '>' + template.args[1] + '</span>';
                                if (template.args[2]) {
                                    if (mode === 'index') break;
                                    result += ' (<span class="translit" lang="' + template.args[0] + '-Latn">' + expandTemplates(template.args[2]) + '</span>)';
                                }
                                break;
                            case 'lang*':
                                if (mode !== 'index') {
                                    ignoreSpace = true;
                                    break;
                                }
                                var rtl = ['ar', 'fa', 'he', 'yi'].includes(template.args[0]);
                                result = '<span lang="' + template.args[0] + '"' + (rtl ? ' dir="rtl"' : '') + '>' + template.args[1] + '</span>';
                                break;
                            case 'lang-code':
                                let langCodeName = langName(template.args[0]);
                                result = '<span class="lang-code-light" lang="" title="' + langCodeName + '"><span class="hidden-inline">[</span>' + template.args[0] + '<span class="hidden-inline">]</span></span>';
                                goOn = true;
                                break;
                            case 'link':
                                // prohibit '_' in link text, for convenience working with wikipedia links
                                result = '<a target="_blank" href="' + encodeURI(template.args[0]) + '">' + (template.args[1] ? expandTemplates(template.args[1]).replaceAll('_', ' ') : htmlEncode(template.args[0])) + '</a>';
                                goOn = true;
                                break;
                            case 'orth':
                            case 'orthi':
                                let orth = htmlEncode(template.args[1]);
                                if (realName === 'orthi') orth = '<i>' + orth + '</i>';
                                var rtl = ['ar', 'fa', 'he', 'yi'].includes(template.args[0]);
                                result = '<span class="orthography" lang="' + template.args[0] + '"' + (rtl ? ' dir="rtl"' : '') + '>' + orth + '</span>';
                                break;
                            case 'raise':
                                result = '<span style="line-height:1;vertical-align:' + encodeURI(template.args[0]) + ';">' + expandTemplates(template.args[1]) + '</span>';
                                goOn = true;
                                break;
                            case 'ref':
                            case 'note':
                                let refStr = template.args.join('|');
                                let refNum = 0;
                                if (/^\d+$/.test(refStr)) refNum = parseInt(refStr);
                                else refNum = activeReferences.indexOf(refStr) + 1;
                                if (refNum === 0) {
                                    refNum = activeReferences.push(refStr);
                                }
                                result = '<sup><button type="button" class="ref-link" data-ref="ref-' + refNum + '" aria-label="' + htmlEncode(label('跳转到注释 ' + refNum, 'Jump to reference ' + refNum)) + '">[' + (realName === 'ref' ? '' : getString('note')) + refNum + ']</button></sup>';
                                break;
                            case 'require':
                                result = '<div data-require="' + htmlEncode(template.args[0]) + '"><span class="content-ajax-loading">' + getString('content-ajax-loading') + '</span></div>';
                                break;
                            case 'ruby':
                                result = '<ruby><rb>' + expandTemplates(template.args[0]) + '</rb><rp> (</rp><rt>' + expandTemplates(template.args[1]) + '</rt><rp>) </rp></ruby>';
                                goOn = true;
                                break;
                            case 'small':
                                result = '<span class="smaller">' + expandTemplates(template.args.join(' ')) + '</span>';
                                goOn = true;
                                break;
                            case 'stat':
                                result = '<span class="stat">' + (stats[template.args[0]] || '') + '</span>';
                                goOn = true;
                                break;
                            case 'string':
                                result = (data.strings[template.args[0]] ? getString(template.args[0]) : template.args[1] || '').replaceAll('$$', '[$$]');
                                if (result) {
                                    for (let q = 1; q < template.args.length && q < 10; q++) {
                                        result = result.replaceAll('$' + q, template.args[q]);
                                    }
                                    result = result.replaceAll('[$$]', '$');
                                }
                                break;
                            case 'tag':
                            case 'tag-red':
                            case 'tag-green':
                                result = '<span class="text-' + realName + '"><span class="hidden-inline">(</span>' + expandTemplates(template.args.join(' ')) + '<span class="hidden-inline">)</span></span>';
                                goOn = true;
                                break;
                            default:
                                let string = data.templates[template.name];
                                if (string && string['en']) {
                                    string = string[langLong] || string[langShort] || string['en'];
                                }
                                if (string && string[template.args.length]) {
                                    let realString = string[template.args.length];
                                    if (typeof realString === 'object') {
                                        realString = realString[langLong] || realString[langShort] || realString['en'];
                                    }
                                    result = realString.replaceAll('$$', '[$$]');
                                    for (let q = 0; q < template.args.length && q < 9; q++) {
                                        result = result.replaceAll('$' + (q + 1), template.args[q]);
                                    }
                                    result = result.replaceAll('[$$]', '$');
                                }
                                break;
                        }

                        let secondPart = str.substring(template.endPosition);
                        if (ignoreSpace) { secondPart = secondPart.trim(); }
                        str = str.substring(0, i) + result + secondPart;
                        if (goOn) {
                            i += result.length;
                        }
                        i--;
                    }
                }
                break;
        }
    }

    if (mode === 'ipa') {
        str = '<span class="ipa-word" tabindex="0" role="button">' + str + '</span>';
    }

    return str;
}

function getPlainIpa(lang, str, mode) {
    str = str || '';
    if (str.includes('|')) str = '<' + str.replaceAll('|', '/') + '>';
    return $('<div>').html(getIpa(str || '', lang, mode || 'std')).text();
}

function getIpa(str, lang, mode) {
    str = str.normalize('NFD');

    if (mode === 'debug') {
        return '<span class="ipa-debug">[' + htmlEncode(str) + ']</span>';
    }

    let unstarredMode = mode.replace('*', '');
    if (mode !== 'keep') {
        [ 'before', lang, 'after' ].forEach(l => {
            if (unstarredMode === 'audio' && l === lang && ipaConversion[l] && ipaConversion[l]['std']) {
                ipaConversion[l]['std'].forEach(rep => str = str.replace(rep[0], rep[1]));
            }
            if (ipaConversion[l] && ipaConversion[l][unstarredMode]) {
                ipaConversion[l][unstarredMode].forEach(rep => str = str.replace(rep[0], rep[1]));
            }
        });
    }

    if (mode === 'std' || mode === 'audio') {
        str = str.replace(/ /g, '</span><span class="ipa-space"> </span><span class="ipa-word" tabindex="0" role="button">')
            .replace(/=(?!")/g, '</span><span class="ipa-liaison">‿</span><span class="ipa-word" tabindex="0" role="button">');
    } else {
        str = str.replace(/ /g, '</span><span class="ipa-space"> </span><span class="ipa-word-non-interactive">')
            .replace(/=(?!")/g, '</span><span class="ipa-liaison">‿</span><span class="ipa-word-non-interactive">');
    }
    str = str.replace(/\./g, '<span class="ipa-dot">.</span>')
        .replace(/([^>])([ˈˌ¹²])/g, '$1<span class="ipa-stress-mark ipa-stress-inside-syllable">$2</span>')
        .replace(/[ˈˌ¹²](?!<\/)/g, '<span class="ipa-stress-mark">$&</span>');

    if (mode === 'std' || mode === 'audio') {
        str = '<span class="ipa-word" tabindex="0" role="button">' + str + '</span>';
    } else {
        str = '<span class="ipa-word-non-interactive">' + str + '</span>';
    }

    if (mode === 'std' || mode === 'std*' || mode === 'audio') {
        str = '<span class="ipa-delimiter">[</span>' + str + '<span class="ipa-delimiter">]</span>';
    } else if (mode !== 'keep') {
        str = '<span class="ipa-delimiter">/</span>' + str + '<span class="ipa-delimiter">/</span>';
    }

    // todo: latin letters won't form ligatures with greek letters,
    // todo: but using '?' isn't a good solution!
    str = str.replace(/b͡β/g, 'b͡?').replace(/t͡θ/g, 't͡?').replace(/q͡χ/g, 'q͡?');
    return str.normalize('NFC');
}

function readTemplate(str, position) {
    let i = position, list = [], templateName = '', substr = '', level = 0;
    while (str[i] === '{') i++;

    for (; i < str.length; i++) {
        if (str[i] === '|' && level === 0) {
            if (templateName) list.push(substr);
            else templateName = substr;
            substr = '';
        }
        else if (str[i] === '{' && str[i + 1] === '{') {
            level++; i++; substr += '{{';
        }
        else if (str[i] === '}' && str[i + 1] === '}') {
            if (level > 0) {
                level--; i++; substr += '}}';
            } else {
                if (templateName) list.push(substr);
                else templateName = substr;
                return {
                    name: templateName,
                    args: list,
                    endPosition: i + 2
                };
            }
        }
        else {
            substr += str[i];
        }
    }
    // return undefined;
}
