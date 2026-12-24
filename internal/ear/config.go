//go:build darwin || linux

// What the library is told of a recognizer, in its own form.
// Change it only together with libraryVersion.

package ear

// config is SherpaOnnxOfflineRecognizerConfig, field by field from the
// header of libraryVersion. Everything unused stays zero.
type config struct {
	sampleRate, featureDim int32

	transducer [3]cstr
	paraformer cstr
	nemo       cstr
	whisper    struct {
		encoder, decoder, language, task       cstr
		tailPaddings, tokenTimes, segmentTimes int32
	}
	tdnn           cstr
	tokens         cstr
	threads, debug int32
	provider       cstr
	modelType      cstr
	modelingUnit   cstr
	bpeVocab       cstr
	telespeech     cstr
	senseVoice     struct {
		model, language cstr
		useITN          int32
	}
	moonshine    [5]cstr
	fireRed      [2]cstr
	dolphin      cstr
	zipformerCTC cstr
	canary       struct {
		names  [4]cstr
		usePnc int32
	}
	wenetCTC    cstr
	omnilingual cstr
	medasr      cstr
	funasrNano  struct {
		names        [6]cstr
		maxNewTokens int32
		temperature  float32
		topP         float32
		seed         int32
		language     cstr
		itn          int32
		hotwords     cstr
	}
	fireRedCTC cstr
	qwen3      struct {
		names                     [4]cstr
		maxTotalLen, maxNewTokens int32
		temperature, topP         float32
		seed                      int32
		hotwords                  cstr
	}
	cohere struct {
		names            [3]cstr
		usePunct, useITN int32
	}
	w2vBertCTC cstr
	kaldi      cstr

	lm struct {
		model cstr
		scale float32
	}
	decodingMethod     cstr
	maxActivePaths     int32
	hotwordsFile       cstr
	hotwordsScore      float32
	ruleFsts, ruleFars cstr
	blankPenalty       float32
	homophones         [3]cstr
	ctcGraph           cstr
	ctcMaxActive       int32
}
