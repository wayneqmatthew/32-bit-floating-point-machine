const convertBtn = document.querySelector(".conversion-card-input-buttons-convert");
const clearBtn = document.querySelector(".conversion-card-input-buttons-clear");
const regexA = /^[+-]?\d*\.\d+$/i;
const regexB = /^[+-]?\d+\.\d*$/i;
const regexC = /^[+-]?\d*\.\d+e[+-]?\d+$/i;
const regexD = /^[+-]?\d+\.\d*e[+-]?\d+$/i;
const regexE = /^[+-]?\d+e[+-]?\d+$/i;
const regexF = /^[+-]?\d+$/i;

convertBtn.addEventListener("click", () => {
    const input = document.getElementById("conversion-card-input-field-id");
    const inputText = input.value.trim();
    const errorBox= document.querySelector(".conversion-card-input-text");

    if (inputText == ""){
        errorBox.hidden=false;
    }
    else if (inputText.toLowerCase() == "nan" || inputText.toLowerCase() == "qnan"){
        document.getElementById("conversion-card-output-result-bits-sign_answer").textContent = "0";
        document.getElementById("conversion-card-output-result-bits-exponent_answer").textContent = "11111111";
        document.getElementById("conversion-card-output-result-bits-mantissa_answer").textContent = "10000000000000000000000";
        document.getElementById("conversion-card-output-result-hex-answer").textContent = "0x7FC00000";
    }
    else if (inputText.toLowerCase() == "snan"){
        document.getElementById("conversion-card-output-result-bits-sign_answer").textContent = "0";
        document.getElementById("conversion-card-output-result-bits-exponent_answer").textContent = "11111111";
        document.getElementById("conversion-card-output-result-bits-mantissa_answer").textContent = "01000000000000000000000";
        document.getElementById("conversion-card-output-result-hex-answer").textContent = "0x7FA00000";
    }
    else if (inputText.toLowerCase() == "-infinity"){
        document.getElementById("conversion-card-output-result-bits-sign_answer").textContent = "1";
        document.getElementById("conversion-card-output-result-bits-exponent_answer").textContent = "11111111";
        document.getElementById("conversion-card-output-result-bits-mantissa_answer").textContent = "00000000000000000000000";
        document.getElementById("conversion-card-output-result-hex-answer").textContent = "0xFF800000";
    }

    else if (inputText.toLowerCase() == "+infinity"){
        document.getElementById("conversion-card-output-result-bits-sign_answer").textContent = "0";
        document.getElementById("conversion-card-output-result-bits-exponent_answer").textContent = "11111111";
        document.getElementById("conversion-card-output-result-bits-mantissa_answer").textContent = "00000000000000000000000";
        document.getElementById("conversion-card-output-result-hex-answer").textContent = "0x7F800000";
    }
    else if (inputText.toLowerCase() == "+0"){
        document.getElementById("conversion-card-output-result-bits-sign_answer").textContent = "0";
        document.getElementById("conversion-card-output-result-bits-exponent_answer").textContent = "00000000";
        document.getElementById("conversion-card-output-result-bits-mantissa_answer").textContent = "00000000000000000000000";
        document.getElementById("conversion-card-output-result-hex-answer").textContent = "0x00000000";
    }
    else if (inputText.toLowerCase() == "-0"){
        document.getElementById("conversion-card-output-result-bits-sign_answer").textContent = "1";
        document.getElementById("conversion-card-output-result-bits-exponent_answer").textContent = "00000000";
        document.getElementById("conversion-card-output-result-bits-mantissa_answer").textContent = "00000000000000000000000";
        document.getElementById("conversion-card-output-result-hex-answer").textContent = "0x80000000";
    }
    else if (regexA.test(inputText) || regexB.test(inputText) || regexC.test(inputText) || regexD.test(inputText) || regexE.test(inputText) || regexF.test(inputText)){        
        const num = Number(inputText);
        let baseNum, decimalNum, quotient, remainder;

        if (num > +3.4e38){
            document.getElementById("conversion-card-output-result-bits-sign_answer").textContent = "0";
            document.getElementById("conversion-card-output-result-bits-exponent_answer").textContent = "11111111";
            document.getElementById("conversion-card-output-result-bits-mantissa_answer").textContent = "00000000000000000000000";
            document.getElementById("conversion-card-output-result-hex-answer").textContent = "0x7F800000";
        }
        else if (num < -3.4e38){
            document.getElementById("conversion-card-output-result-bits-sign_answer").textContent = "1";
            document.getElementById("conversion-card-output-result-bits-exponent_answer").textContent = "11111111";
            document.getElementById("conversion-card-output-result-bits-mantissa_answer").textContent = "00000000000000000000000";
            document.getElementById("conversion-card-output-result-hex-answer").textContent = "0xFF800000";
        }
        else{
            num = Math.abs(Number(inputText));
            baseNum = Math.floor(num);
            decimalNum = baseNum - num;


            quotient = baseNum;
            while (quotient >= 2){
                remainder = quotient % 2;
                quotient = quotient * 1.0 / 2;
            }
        }
    }
});

clearBtn.addEventListener("click", () => {
    const input = document.getElementById("conversion-card-input-field-id");
    const errorBox= document.querySelector(".conversion-card-input-text");

    errorBox.hidden = true;

    input.value = "";

    document.getElementById("conversion-card-output-result-bits-sign_answer").textContent = "";
    document.getElementById("conversion-card-output-result-bits-exponent_answer").textContent = "";
    document.getElementById("conversion-card-output-result-bits-mantissa_answer").textContent = "";
    document.getElementById("conversion-card-output-result-hex-answer").textContent = "";


});